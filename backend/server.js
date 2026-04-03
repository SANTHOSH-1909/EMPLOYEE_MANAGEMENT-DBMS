// server.js — WorkForce Pro Backend (Fixed)
const express = require('express');
const cors    = require('cors');
const bcrypt  = require('bcryptjs');
const db      = require('./db');

const app  = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// ══════════════════════════════════════════════════════════════
// AUTH
// ══════════════════════════════════════════════════════════════
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Email and password required' });

  const sql = `
    SELECT u.id, u.email, u.password, u.role, u.employee_id,
           e.name, e.phone, e.department_id, e.position, e.salary,
           e.status AS emp_status, d.name AS department_name
    FROM users u
    LEFT JOIN employees e ON u.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    WHERE u.email = ?
  `;
  db.query(sql, [email], async (err, rows) => {
    if (err)          return res.status(500).json({ error: err.message });
    if (!rows.length) return res.status(401).json({ error: 'Invalid email or password' });

    const user = rows[0];
    const ok   = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ error: 'Invalid email or password' });

    res.json({
      id:              user.id,
      role:            user.role,
      email:           user.email,
      name:            user.name || 'Admin',
      employee_id:     user.employee_id,
      department_id:   user.department_id,
      department_name: user.department_name,
      position:        user.position,
      salary:          user.salary,
      emp_status:      user.emp_status
    });
  });
});

// ══════════════════════════════════════════════════════════════
// DEPARTMENTS
// ══════════════════════════════════════════════════════════════
app.get('/api/departments', (req, res) => {
  db.query('SELECT * FROM departments ORDER BY name', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/departments', (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });
  db.query('INSERT INTO departments (name) VALUES (?)', [name], (err, r) => {
    if (err) {
      if (err.code === 'ER_DUP_ENTRY')
        return res.status(409).json({ error: 'Department already exists' });
      return res.status(500).json({ error: err.message });
    }
    res.status(201).json({ message: 'Department created', id: r.insertId });
  });
});

app.delete('/api/departments/:id', (req, res) => {
  db.query('DELETE FROM departments WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Deleted' });
  });
});

// ══════════════════════════════════════════════════════════════
// EMPLOYEES
// ══════════════════════════════════════════════════════════════
app.get('/api/employees', (req, res) => {
  const sql = `
    SELECT e.*, d.name AS department_name
    FROM employees e
    LEFT JOIN departments d ON e.department_id = d.id
    ORDER BY e.created_at DESC
  `;
  db.query(sql, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/employees/:id', (req, res) => {
  const sql = `
    SELECT e.*, d.name AS department_name
    FROM employees e
    LEFT JOIN departments d ON e.department_id = d.id
    WHERE e.id = ?
  `;
  db.query(sql, [req.params.id], (err, rows) => {
    if (err)          return res.status(500).json({ error: err.message });
    if (!rows.length) return res.status(404).json({ error: 'Employee not found' });
    res.json(rows[0]);
  });
});

// POST /api/employees — Add employee + auto-create user (password = phone)
app.post('/api/employees', async (req, res) => {
  const { name, email, phone, department_id, position, salary, hire_date, status } = req.body;
  if (!name || !email || !phone)
    return res.status(400).json({ error: 'Name, Email and Phone are required' });

  const empSql = `
    INSERT INTO employees (name, email, phone, department_id, position, salary, hire_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  db.query(
    empSql,
    [name, email, phone, department_id || null, position || null, salary || 0, hire_date || null, status || 'Active'],
    async (err, result) => {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY')
          return res.status(409).json({ error: 'Email already exists' });
        return res.status(500).json({ error: err.message });
      }
      const empId = result.insertId;
      // Auto-create login: password = phone number
      try {
        const hash = await bcrypt.hash(phone, 10);
        db.query(
          `INSERT INTO users (email, password, role, employee_id) VALUES (?, ?, 'employee', ?)
           ON DUPLICATE KEY UPDATE password = VALUES(password)`,
          [email, hash, empId],
          (err2) => { if (err2) console.error('User creation error:', err2.message); }
        );
      } catch (e) { console.error('bcrypt error:', e.message); }

      res.status(201).json({
        message: 'Employee added. Login password = their phone number.',
        id: empId
      });
    }
  );
});

// PUT /api/employees/:id
app.put('/api/employees/:id', (req, res) => {
  const id = req.params.id;
  const { name, email, phone, department_id, position, salary, hire_date, status } = req.body;

  if (!name || !email)
    return res.status(400).json({ error: 'Name and Email are required' });

  const sql = `
    UPDATE employees
    SET name=?, email=?, phone=?, department_id=?, position=?, salary=?, hire_date=?, status=?
    WHERE id=?
  `;
  db.query(
    sql,
    [name, email, phone || '', department_id || null, position || null, salary || 0, hire_date || null, status || 'Active', id],
    (err, r) => {
      if (err) return res.status(500).json({ error: err.message });
      if (r.affectedRows === 0) return res.status(404).json({ error: 'Employee not found' });
      // Keep user email in sync
      db.query('UPDATE users SET email=? WHERE employee_id=?', [email, id], () => {});
      res.json({ message: 'Employee updated' });
    }
  );
});

// DELETE /api/employees/:id
app.delete('/api/employees/:id', (req, res) => {
  db.query('DELETE FROM employees WHERE id = ?', [req.params.id], (err, r) => {
    if (err) return res.status(500).json({ error: err.message });
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ message: 'Employee deleted' });
  });
});

// PUT /api/employees/:id/salary — Update only salary field
app.put('/api/employees/:id/salary', (req, res) => {
  const { salary } = req.body;
  if (salary === undefined || salary === null || salary === '')
    return res.status(400).json({ error: 'Salary value required' });

  db.query(
    'UPDATE employees SET salary=? WHERE id=?',
    [Number(salary), req.params.id],
    (err, r) => {
      if (err) return res.status(500).json({ error: err.message });
      if (r.affectedRows === 0) return res.status(404).json({ error: 'Employee not found' });
      res.json({ message: 'Salary updated', salary: Number(salary) });
    }
  );
});

// ══════════════════════════════════════════════════════════════
// LEAVE REQUESTS
// ══════════════════════════════════════════════════════════════
app.get('/api/leaves', (req, res) => {
  const sql = `
    SELECT lr.*,
           e.name  AS employee_name,
           d.name  AS department_name,
           DATEDIFF(lr.to_date, lr.from_date) + 1 AS days
    FROM leave_requests lr
    JOIN  employees   e ON lr.employee_id  = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    ORDER BY lr.created_at DESC
  `;
  db.query(sql, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/leaves/employee/:empId', (req, res) => {
  const sql = `
    SELECT *, DATEDIFF(to_date, from_date) + 1 AS days
    FROM leave_requests
    WHERE employee_id = ?
    ORDER BY created_at DESC
  `;
  db.query(sql, [req.params.empId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/leaves', (req, res) => {
  const { employee_id, leave_type, from_date, to_date, reason } = req.body;
  if (!employee_id || !leave_type || !from_date || !to_date || !reason)
    return res.status(400).json({ error: 'All fields required' });

  db.query(
    `INSERT INTO leave_requests (employee_id, leave_type, from_date, to_date, reason) VALUES (?,?,?,?,?)`,
    [employee_id, leave_type, from_date, to_date, reason],
    (err, r) => {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ message: 'Leave submitted', id: r.insertId });
    }
  );
});

app.patch('/api/leaves/:id/status', (req, res) => {
  const { status, reviewed_by } = req.body;
  if (!['Approved', 'Rejected'].includes(status))
    return res.status(400).json({ error: 'Status must be Approved or Rejected' });

  db.query(
    `UPDATE leave_requests SET status=?, reviewed_by=?, reviewed_at=NOW() WHERE id=?`,
    [status, reviewed_by || null, req.params.id],
    (err, r) => {
      if (err) return res.status(500).json({ error: err.message });
      if (r.affectedRows === 0) return res.status(404).json({ error: 'Not found' });
      res.json({ message: `Leave ${status}` });
    }
  );
});

app.delete('/api/leaves/:id', (req, res) => {
  db.query('DELETE FROM leave_requests WHERE id=?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Deleted' });
  });
});

// ══════════════════════════════════════════════════════════════
// ANNOUNCEMENTS
// ══════════════════════════════════════════════════════════════
app.get('/api/announcements', (req, res) => {
  db.query('SELECT * FROM announcements ORDER BY created_at DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/announcements', (req, res) => {
  const { title, message, category, priority, posted_by } = req.body;
  if (!title || !message)
    return res.status(400).json({ error: 'Title and message required' });

  db.query(
    `INSERT INTO announcements (title, message, category, priority, posted_by) VALUES (?,?,?,?,?)`,
    [title, message, category || 'General', priority || 'Normal', posted_by || 1],
    (err, r) => {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ message: 'Announcement posted', id: r.insertId });
    }
  );
});

app.delete('/api/announcements/:id', (req, res) => {
  db.query('DELETE FROM announcements WHERE id=?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Deleted' });
  });
});

// ══════════════════════════════════════════════════════════════
// PAYROLL  — IMPORTANT: specific routes BEFORE parameterised ones
// ══════════════════════════════════════════════════════════════

// GET /api/payroll — all payroll records with employee + dept info
app.get('/api/payroll', (req, res) => {
  const sql = `
    SELECT p.*,
           e.name AS employee_name, e.position, e.salary AS current_salary,
           d.name AS department_name
    FROM payroll p
    JOIN  employees   e ON p.employee_id  = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    ORDER BY p.month DESC, e.name ASC
  `;
  db.query(sql, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// POST /api/payroll/generate-all  — MUST be before /employee/:id
app.post('/api/payroll/generate-all', (req, res) => {
  const { month } = req.body;
  if (!month)
    return res.status(400).json({ error: 'month required (YYYY-MM)' });

  db.query("SELECT id, salary FROM employees WHERE status='Active'", (err, emps) => {
    if (err)        return res.status(500).json({ error: err.message });
    if (!emps.length) return res.json({ message: 'No active employees found' });

    let completed = 0;
    let failed    = 0;

    emps.forEach(emp => {
      const gross = Number(emp.salary) || 0;
      const hra   = Math.round(gross * 0.40);
      const da    = Math.round(gross * 0.10);
      const basic = gross - hra - da;
      const pf    = Math.round(gross * 0.12);
      const tax   = Math.round(gross * 0.05);
      const net   = gross - pf - tax;

      const sql = `
        INSERT INTO payroll
          (employee_id, month, gross_salary, basic, hra, da, pf_deduction, tax_deduction, net_salary)
        VALUES (?,?,?,?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE
          gross_salary  = VALUES(gross_salary),
          basic         = VALUES(basic),
          hra           = VALUES(hra),
          da            = VALUES(da),
          pf_deduction  = VALUES(pf_deduction),
          tax_deduction = VALUES(tax_deduction),
          net_salary    = VALUES(net_salary),
          generated_at  = NOW()
      `;
      db.query(sql, [emp.id, month, gross, basic, hra, da, pf, tax, net], (err2) => {
        if (err2) { failed++; console.error('Payroll gen error:', err2.message); }
        else completed++;
        if (completed + failed === emps.length) {
          res.json({
            message:   `Payslips generated for ${completed} employee(s)`,
            generated: completed,
            failed
          });
        }
      });
    });
  });
});

// POST /api/payroll/generate — single employee
app.post('/api/payroll/generate', (req, res) => {
  const { employee_id, month } = req.body;
  if (!employee_id || !month)
    return res.status(400).json({ error: 'employee_id and month required' });

  db.query('SELECT salary, name FROM employees WHERE id=?', [employee_id], (err, rows) => {
    if (err || !rows.length)
      return res.status(404).json({ error: 'Employee not found' });

    const gross = Number(rows[0].salary) || 0;
    const hra   = Math.round(gross * 0.40);
    const da    = Math.round(gross * 0.10);
    const basic = gross - hra - da;
    const pf    = Math.round(gross * 0.12);
    const tax   = Math.round(gross * 0.05);
    const net   = gross - pf - tax;

    const sql = `
      INSERT INTO payroll
        (employee_id, month, gross_salary, basic, hra, da, pf_deduction, tax_deduction, net_salary)
      VALUES (?,?,?,?,?,?,?,?,?)
      ON DUPLICATE KEY UPDATE
        gross_salary  = VALUES(gross_salary),
        basic         = VALUES(basic),
        hra           = VALUES(hra),
        da            = VALUES(da),
        pf_deduction  = VALUES(pf_deduction),
        tax_deduction = VALUES(tax_deduction),
        net_salary    = VALUES(net_salary),
        generated_at  = NOW()
    `;
    db.query(sql, [employee_id, month, gross, basic, hra, da, pf, tax, net], (err2) => {
      if (err2) return res.status(500).json({ error: err2.message });
      res.json({
        message: `Payslip generated for ${rows[0].name}`,
        month, gross, basic, hra, da, pf, tax, net
      });
    });
  });
});

// GET /api/payroll/employee/:empId  — payroll history for one employee
app.get('/api/payroll/employee/:empId', (req, res) => {
  const sql = `
    SELECT p.*,
           e.name AS employee_name, e.position,
           d.name AS department_name
    FROM payroll p
    JOIN  employees   e ON p.employee_id  = e.id
    LEFT JOIN departments d ON e.department_id = d.id
    WHERE p.employee_id = ?
    ORDER BY p.month DESC
  `;
  db.query(sql, [req.params.empId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// ══════════════════════════════════════════════════════════════
// STATS
// ══════════════════════════════════════════════════════════════
app.get('/api/stats', (req, res) => {
  const queries = {
    total:          'SELECT COUNT(*) AS n FROM employees',
    active:         "SELECT COUNT(*) AS n FROM employees WHERE status='Active'",
    inactive:       "SELECT COUNT(*) AS n FROM employees WHERE status='Inactive'",
    departments:    'SELECT COUNT(*) AS n FROM departments',
    leaves_pending: "SELECT COUNT(*) AS n FROM leave_requests WHERE status='Pending'",
    total_payroll:  `SELECT IFNULL(SUM(net_salary),0) AS n FROM payroll WHERE month=DATE_FORMAT(NOW(),'%Y-%m')`
  };

  const result  = {};
  let remaining = Object.keys(queries).length;

  Object.entries(queries).forEach(([key, sql]) => {
    db.query(sql, (err, rows) => {
      result[key] = err ? 0 : Number(rows[0].n);
      if (--remaining === 0) res.json(result);
    });
  });
});

// ══════════════════════════════════════════════════════════════
// START
// ══════════════════════════════════════════════════════════════
app.listen(PORT, () => {
  console.log(`\n🚀 WorkForce Pro API → http://localhost:${PORT}`);
  console.log('─'.repeat(50));
  console.log('  POST   /api/auth/login');
  console.log('  GET/POST          /api/employees');
  console.log('  GET/PUT/DELETE    /api/employees/:id');
  console.log('  PUT               /api/employees/:id/salary');
  console.log('  GET/POST          /api/departments');
  console.log('  DELETE            /api/departments/:id');
  console.log('  GET/POST          /api/leaves');
  console.log('  GET               /api/leaves/employee/:empId');
  console.log('  PATCH             /api/leaves/:id/status');
  console.log('  GET/POST          /api/announcements');
  console.log('  DELETE            /api/announcements/:id');
  console.log('  GET               /api/payroll');
  console.log('  POST              /api/payroll/generate');
  console.log('  POST              /api/payroll/generate-all');
  console.log('  GET               /api/payroll/employee/:empId');
  console.log('  GET               /api/stats');
  console.log('─'.repeat(50)+'\n');
});