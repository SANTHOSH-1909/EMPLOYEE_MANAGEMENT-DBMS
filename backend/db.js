// db.js — MySQL Connection
const mysql = require('mysql2');

const db = mysql.createConnection({
  host:     'localhost',
  user:     'root',
  password: '1909',        // ⚠️ Change to YOUR MySQL password
  database: 'workforce_pro'
});

db.connect((err) => {
  if (err) {
    console.error('❌ MySQL connection failed:', err.message);
    process.exit(1);
  }
  console.log('✅ Connected to MySQL → workforce_pro');
});

module.exports = db;