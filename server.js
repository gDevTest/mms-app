require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const session = require('express-session');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'mms-jwt-secret-key-2026';

// --- MIDDLEWARE ---
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

console.log("Connecting to host:", process.env.DB_HOST);

app.use(session({
    secret: process.env.SESSION_SECRET || 'mms-session-key-2024',
    resave: false,
    saveUninitialized: false,
    proxy: true, // Crucial for GitHub Codespaces
    cookie: { 
        secure: true, 
        sameSite: 'none', 
        maxAge: 24 * 60 * 60 * 1000 
    }
}));

// --- DATABASE CONNECTION ---
// Optimized: Removed the redundant second pool definition
// REPLACE your current db definition with this:
const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: 20000, 
    ssl: {
        rejectUnauthorized: false 
    }
});

// Add this immediately below to debug the Hostinger connection
async function testConnection() {
    try {
        const connection = await db.getConnection();
        console.log('✅ Database Connected Successfully to Hostinger');
        connection.release();
    } catch (err) {
        console.error('❌ Database Connection Failed!');
        console.error('--- ERROR DETAILS ---');
        console.error('Code:', err.code);     
        console.error('Message:', err.message);
        console.error('----------------------');
    }
}
testConnection();

// --- AUTHENTICATION MIDDLEWARE ---
const authenticate = (req, res, next) => {
    // Check for token in Authorization header or Session
    const authHeader = req.headers['authorization'];
    const token = (authHeader && authHeader.split(' ')[1]) || req.session.token;

    if (!token) {
        console.warn("⚠️ Access Denied: No token provided");
        return res.status(401).json({ error: 'Session expirée ou non autorisée' });
    }

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) {
            console.error("❌ JWT Verification Error:", err.message);
            return res.status(401).json({ error: 'Token invalide' });
        }
        req.userId = decoded.userId;
        req.userRole = decoded.role;
        next();
    });
};

const requireRole = (roles) => (req, res, next) => {
    if (!roles.includes(req.userRole)) {
        console.warn(`🚫 Forbidden: Role ${req.userRole} lacks permission`);
        return res.status(403).json({ error: 'Accès refusé' });
    }
    next();
};

// --- AUTH & PASSWORD ROUTES ---

app.post('/api/login', async (req, res) => {
    console.log(`\n--- Login Attempt: ${req.body.email} ---`);
    try {
        const { email, password } = req.body;
        const cleanEmail = email.trim().toLowerCase(); // Normalize email

        // 1. Check STAFF Table
        console.log(`🔍 SQL Query: Searching for [${cleanEmail}]`);

        // FIX: Added 'role' to the SELECT statement
        const [users] = await db.execute(
            'SELECT userId, fullName, passwordHash, isActive, role FROM users WHERE email = ? AND isActive = 1', 
            [cleanEmail]
        );

        if (users.length > 0) {
            const user = users[0];
            const isMatch = await bcrypt.compare(password, user.passwordHash);
            
            if (isMatch) {
                console.log(`✅ Staff Login: ${user.fullName}`);
                const token = jwt.sign(
                    { userId: user.userId, role: user.role }, 
                    JWT_SECRET, 
                    { expiresIn: '24h' }
                );
                
                req.session.token = token;
                return req.session.save(() => {
                    res.json({ 
                        success: true, 
                        token, 
                        user: { id: user.userId, name: user.fullName, role: user.role, type: 'STAFF' } 
                    });
                });
            } else {
                console.warn("❌ Password mismatch for Staff");
            }
        } else {
            // Debugging logic for Staff check
            const [check] = await db.execute('SELECT email, isActive FROM users WHERE email = ?', [cleanEmail]);
            if (check.length > 0) {
                console.log(`⚠️ Note: User exists but isActive is ${check[0].isActive}.`);
            } else {
                console.log("ℹ️ Not found in Staff table, checking Members...");
            }
        }

        // 2. Check MEMBERS Table
        const [members] = await db.execute('SELECT * FROM members WHERE email = ? AND status != "INACTIVE"', [cleanEmail]);
        if (members.length > 0) {
            const member = members[0];
            // Use password.trim() to avoid accidental space errors
            if (password.trim() === member.memberId.trim()) {
                console.log(`✅ Member Login: ${member.fullName}`);
                const token = jwt.sign({ userId: member.memberId, role: 'MEMBER' }, JWT_SECRET, { expiresIn: '24h' });
                
                req.session.token = token;
                return req.session.save(() => {
                    res.json({ 
                        success: true, 
                        token, 
                        user: { id: member.memberId, name: member.fullName, role: 'MEMBER', type: 'MEMBER' } 
                    });
                });
            }
        }

        console.warn("❌ Login failed: No match in Staff or Member tables");
        res.status(401).json({ error: 'Identifiants invalides' });

    } catch (err) { 
        console.error("🔥 Server Error during login:", err.stack); // Use err.stack for better debugging
        res.status(500).json({ error: "Erreur interne du serveur" }); 
    }
});



app.post('/api/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        const [users] = await db.execute('SELECT userId FROM users WHERE email = ? AND isActive = TRUE', [email]);
        if (users.length === 0) return res.status(403).json({ error: 'Staff account only.' });

        const resetToken = crypto.randomBytes(32).toString('hex');
        const resetExpires = new Date(Date.now() + 3600000); 

        await db.execute('UPDATE users SET resetToken = ?, resetCreatedAt = ? WHERE email = ?', [resetToken, resetExpires, email]);
        res.json({ success: true, token: resetToken }); 
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/reset-password', async (req, res) => {
    try {
        const { token, newPassword } = req.body;
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        const [result] = await db.execute(
            'UPDATE users SET passwordHash = ?, resetToken = NULL, resetCreatedAt = NULL WHERE resetToken = ? AND resetCreatedAt > NOW()',
            [hashedPassword, token]
        );
        if (result.affectedRows === 0) return res.status(400).json({ error: 'Invalid token.' });
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});


// --- DASHBOARD STATS ---
app.get('/api/dashboard/stats', authenticate, async (req, res) => {
    try {
        // We only query the most reliable table: members
        const [counts] = await db.query(`SELECT COUNT(*) as total FROM members WHERE status = 'ACTIVE'`);
        
        res.json({
            success: true,
            activeMembers: counts[0].total || 0,
            totalRpn: 0,
            mutualFundsAvail: 0,
            totalMutualGifts: 0,
            totalMembers: counts[0].total || 0 // Added to match your UI expectations
        });
    } catch (err) {
        console.error("⚠️ Dashboard Error (Safe Mode):", err.message);
        // We send a 200 with zeros so the frontend doesn't crash
        res.status(200).json({ 
            success: true, 
            activeMembers: 0, 
            totalRpn: 0, 
            mutualFundsAvail: 0, 
            totalMutualGifts: 0 
        });
    }
});


// --- MEMBERS CRUD ---
app.get('/api/members', authenticate, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM members ORDER BY submittedAt DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/members', authenticate, requireRole(['ADMIN', 'TRESORERIE']), async (req, res) => {
    try {
        const { fullName, gender, email, phone, city, province, registrationDate } = req.body;
        const memberId = `MEM${Date.now()}`;
        const [result] = await db.execute(
            'INSERT INTO members (memberId, fullName, gender, email, phone, city, province, registrationDate, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, "PROBATION")',
            [memberId, fullName, gender, email, phone, city, province, registrationDate]
        );
        res.json({ success: true, id: result.insertId });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/members/:id', authenticate, requireRole(['ADMIN', 'TRESORERIE']), async (req, res) => {
    try {
        const { fullName, gender, email, phone, city, province, status } = req.body;
        await db.execute(
            'UPDATE members SET fullName = ?, gender = ?, email = ?, phone = ?, city = ?, province = ?, status = ? WHERE id = ?',
            [fullName, gender, email, phone, city, province, status, req.params.id]
        );
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/members/:id', authenticate, requireRole(['ADMIN']), async (req, res) => {
    try {
        await db.execute('UPDATE members SET status = "INACTIVE" WHERE id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- CONTRIBUTIONS CRUD ---
app.get('/api/contributions', authenticate, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT c.*, m.fullName as member_name FROM contributions c JOIN members m ON c.memberId = m.memberId ORDER BY c.submittedAt DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/contributions', authenticate, requireRole(['ADMIN', 'TRESORERIE']), async (req, res) => {
    try {
        const { memberId, functionFees, mutualFunds, rpnFees, interacRef, totalContribution } = req.body;
        await db.execute(
            'INSERT INTO contributions (memberId, functionFees, mutualFunds, rpnFees, interacRef, totalContribution, submittedBy) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [memberId, functionFees || 0, mutualFunds || 0, rpnFees || 0, interacRef, totalContribution, req.userId]
        );
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- MUTUAL GIFTS CRUD ---
app.get('/api/mutual-gifts', authenticate, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT mg.*, m.fullName as member_name FROM mutual_gifts mg JOIN members m ON mg.memberId = m.memberId ORDER BY mg.giftDate DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/mutual-gifts', authenticate, requireRole(['ADMIN', 'TRESORERIE']), async (req, res) => {
    try {
        const { memberId, amount, giftDate, recipientName } = req.body;
        await db.execute(
            'INSERT INTO mutual_gifts (memberId, amount, giftDate, recipientName, status, submittedBy) VALUES (?, ?, ?, ?, "PAID", ?)',
            [memberId, amount, giftDate, recipientName, req.userId]
        );
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- EXPENSES CRUD ---
app.get('/api/expenses', authenticate, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM expenses ORDER BY expenseDate DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/expenses', authenticate, requireRole(['ADMIN', 'TRESORERIE']), async (req, res) => {
    try {
        const { description, amount, expenseDate, category } = req.body;
        await db.execute('INSERT INTO expenses (description, amount, expenseDate, category, submittedBy) VALUES (?, ?, ?, ?, ?)', [description, amount, expenseDate, category, req.userId]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- RPN DEATH PAYMENTS ---
app.get('/api/rpn-death-payments', authenticate, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM rpnDeathPayments ORDER BY paymentDate DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/rpn-death-payments', authenticate, requireRole(['ADMIN', 'RPN_MGMNT']), async (req, res) => {
    try {
        const { memberId, deceasedFullName, amountRequired, paymentDate, relationship } = req.body;
        await db.execute(
            'INSERT INTO rpnDeathPayments (memberId, deceasedFullName, amountRequired, paymentDate, relationship, status, submittedBy) VALUES (?, ?, ?, ?, ?, "PAID", ?)',
            [memberId, deceasedFullName, amountRequired, paymentDate, relationship, req.userId]
        );
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- ATTENDANCE ---
app.get('/api/attendance', authenticate, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT a.*, m.fullName as member_name FROM attendance a JOIN members m ON a.memberId = m.id ORDER BY a.eventDate DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- SECRETARY REPORTS ---
app.get('/api/secretary-reports', authenticate, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM secretary_reports ORDER BY reportDate DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- USERS MANAGEMENT (Admin Only) ---
app.get('/api/users', authenticate, requireRole(['ADMIN']), async (req, res) => {
    try {
        const [rows] = await db.query('SELECT userId, username, fullName, email, role, isActive, createdAt FROM users');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- SYSTEM ---
app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

// Database connection check
db.getConnection()
    .then(conn => {
        console.log("✅ Database Connected Successfully!");
        conn.release();
    })
    .catch(err => {
        console.error("❌ Database Connection Failed:", err.message);
    });