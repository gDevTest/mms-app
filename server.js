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
//const PORT = process.env.PORT || 3000;
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'mms-jwt-secret-key-2026';

// --- MIDDLEWARE ---
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
    secret: process.env.SESSION_SECRET || 'mms-session-key-2024',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

// --- DATABASE CONNECTION (Using Pool for Stability) ---
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'mms_ndeDb',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});
const db = pool.promise();

// --- AUTHENTICATION MIDDLEWARE ---
const authenticate = (req, res, next) => {
    const token = req.headers['authorization']?.split(' ')[1] || req.session.token;
    if (!token) return res.status(401).json({ error: 'No token provided' });

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) return res.status(401).json({ error: 'Invalid token' });
        req.userId = decoded.userId;
        req.userRole = decoded.role;
        next();
    });
};

const requireRole = (roles) => (req, res, next) => {
    if (!roles.includes(req.userRole)) return res.status(403).json({ error: 'Access denied' });
    next();
};

// --- AUTH & PASSWORD ROUTES ---

app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // 1. Check STAFF Table
        const [users] = await db.execute('SELECT * FROM users WHERE email = ? AND isActive = TRUE', [email]);
        if (users.length > 0) {
            const user = users[0];
            if (await bcrypt.compare(password, user.passwordHash)) {
                const token = jwt.sign({ userId: user.userId, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
                req.session.token = token;
                return res.json({ success: true, token, user: { id: user.userId, name: user.fullName, role: user.role, type: 'STAFF' } });
            }
        }

        // 2. Check MEMBERS Table (Using Member ID as password)
        const [members] = await db.execute('SELECT * FROM members WHERE email = ? AND status != "INACTIVE"', [email]);
        if (members.length > 0) {
            const member = members[0];
            if (password === member.memberId) {
                const token = jwt.sign({ userId: member.memberId, role: 'MEMBER' }, JWT_SECRET, { expiresIn: '24h' });
                req.session.token = token;
                return res.json({ success: true, token, user: { id: member.memberId, name: member.fullName, role: 'MEMBER', type: 'MEMBER' } });
            }
        }

        res.status(401).json({ error: 'Invalid credentials' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        const [users] = await db.execute('SELECT userId FROM users WHERE email = ? AND isActive = TRUE', [email]);
        if (users.length === 0) return res.status(403).json({ error: 'Staff account only. Members use Member ID.' });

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
        if (result.affectedRows === 0) return res.status(400).json({ error: 'Invalid or expired token.' });
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- DASHBOARD STATS ---
app.get('/api/dashboard/stats', authenticate, async (req, res) => {
    try {
        const [counts] = await db.query(`
            SELECT 
                (SELECT COUNT(*) FROM members) as totalMembers,
                (SELECT COUNT(*) FROM members WHERE status = "ACTIVE") as activeMembers,
                (SELECT COUNT(*) FROM members WHERE status = "PROBATION") as probationMembers,
                (SELECT COUNT(*) FROM members WHERE isRpnMber = TRUE) as totalRpn
            FROM members LIMIT 1
        `);
        const [sums] = await db.query(`
            SELECT 
                (SELECT SUM(amount) FROM mutual_gifts) as totalMutualGifts,
                (SELECT SUM(amountRequired) FROM rpnDeathPayments) as totalRpnDeathPaid,
                (SELECT SUM(mutualFunds) FROM contributions) as mutualFundsAvail,
                (SELECT SUM(rpnFees) FROM contributions) as rpnFundsAvail
            FROM contributions LIMIT 1
        `);

        res.json({ ...counts[0], ...sums[0] });
    } catch (err) { res.status(500).json({ error: err.message }); }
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

// --- RPN DEATH PAYMENTS CRUD ---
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

// --- ATTENDANCE & SECRETARY REPORTS ---
app.get('/api/attendance', authenticate, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT a.*, m.fullName as member_name FROM attendance a JOIN members m ON a.memberId = m.id ORDER BY a.eventDate DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/attendance', authenticate, requireRole(['ADMIN', 'CENSORAT']), async (req, res) => {
    try {
        const { memberId, eventDate, eventType, status, fineAmount } = req.body;
        await db.execute(
            'INSERT INTO attendance (memberId, eventDate, eventType, status, fineAmount, submittedBy) VALUES (?, ?, ?, ?, ?, ?)',
            [memberId, eventDate, eventType, status, fineAmount || 0, req.userId]
        );
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/secretary-reports', authenticate, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM secretary_reports ORDER BY reportDate DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/secretary-reports', authenticate, requireRole(['ADMIN', 'SECRETARIAT']), async (req, res) => {
    try {
        const { reportTitle, reportDate, content } = req.body;
        await db.execute(
            'INSERT INTO secretary_reports (reportTitle, reportDate, content, submittedBy) VALUES (?, ?, ?, ?)',
            [reportTitle, reportDate, content, req.userId]
        );
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- USERS MANAGEMENT (Admin Only) ---
app.get('/api/users', authenticate, requireRole(['ADMIN']), async (req, res) => {
    try {
        const [rows] = await db.query('SELECT userId, username, fullName, email, role, isActive, createdAt FROM users');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/users', authenticate, requireRole(['ADMIN']), async (req, res) => {
    try {
        const { username, fullName, email, role, password } = req.body;
        const hash = await bcrypt.hash(password, 10);
        await db.execute(
            'INSERT INTO users (username, fullName, email, passwordHash, role, isActive) VALUES (?, ?, ?, ?, ?, TRUE)',
            [username, fullName, email, hash, role]
        );
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/users/:id/status', authenticate, requireRole(['ADMIN']), async (req, res) => {
    try {
        await db.execute('UPDATE users SET isActive = ? WHERE userId = ?', [req.body.isActive, req.params.id]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- SYSTEM ---
app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));






// Add this to server.js to test connection on startup
db.getConnection()
    .then(conn => {
        console.log("✅ Database Connected Successfully!");
        conn.release();
    })
    .catch(err => {
        console.error("❌ Database Connection Failed:", err.message);
    });