// seed.js — Run once after schema.sql to create user accounts
// Usage: node seed.js

const bcrypt = require('bcryptjs');
const db = require('./db');

async function seed() {
  console.log('\n🌱 Starting database seed...\n');

  // ─── Create Admin User ─────────────────────────────────
  const adminEmail    = 'admin@company.com';
  const adminPassword = 'Admin@2024';
  const adminHash     = await bcrypt.hash(adminPassword, 10);

  db.query(
    `INSERT INTO users (email, password, role, employee_id) VALUES (?, ?, 'admin', NULL)
     ON DUPLICATE KEY UPDATE password = VALUES(password)`,
    [adminEmail, adminHash],
    (err) => {
      if (err) { console.error('❌ Admin seed failed:', err.message); return; }
      console.log(`✅ Admin user created`);
      console.log(`   Email   : ${adminEmail}`);
      console.log(`   Password: ${adminPassword}\n`);
    }
  );

  // ─── Create Employee Users (password = phone number) ───
  db.query('SELECT id, name, email, phone FROM employees', async (err, employees) => {
    if (err) { console.error('❌ Could not fetch employees:', err.message); return; }

    for (const emp of employees) {
      const hash = await bcrypt.hash(emp.phone, 10);
      db.query(
        `INSERT INTO users (email, password, role, employee_id) VALUES (?, ?, 'employee', ?)
         ON DUPLICATE KEY UPDATE password = VALUES(password)`,
        [emp.email, hash, emp.id],
        (err2) => {
          if (err2) { console.error(`❌ Failed for ${emp.name}:`, err2.message); return; }
          console.log(`✅ Employee: ${emp.name}`);
          console.log(`   Email   : ${emp.email}`);
          console.log(`   Password: ${emp.phone}  (phone number)\n`);
        }
      );
    }

    setTimeout(() => {
      console.log('✅ Seeding complete! You can now log in.\n');
      process.exit(0);
    }, 2000);
  });
}

seed().catch(console.error);