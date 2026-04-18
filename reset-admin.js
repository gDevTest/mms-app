require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function reset() {
    const db = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        port: 3306
    });

    const newPassword = 'Admin123';
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(newPassword, salt);

    try {
        await db.execute(
            'UPDATE users SET passwordHash = ?, isActive = 1 WHERE email = ?',
            [hash, 'admin@mms.com']
        );
        console.log("✅ Database updated successfully!");
        console.log(`🔑 New Password set to: ${newPassword}`);
        console.log(`📝 New Hash generated: ${hash}`);
    } catch (err) {
        console.error("❌ Reset failed:", err.message);
    } finally {
        await db.end();
    }
}

reset();