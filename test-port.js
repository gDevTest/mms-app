const net = require('net');
const client = net.connect(3306, 'srv1543.hstgr.io', () => {
    console.log('✅ Connection to Hostinger Port 3306 Successful!');
    process.exit();
});
client.on('error', (err) => {
    console.error('❌ Port 3306 is blocked:', err.message);
    process.exit();
});
