-- ============================================================
-- WORKFORCE PRO — Complete MySQL Schema (Final Version)
-- Run this ENTIRE file in MySQL Workbench
-- ============================================================

DROP DATABASE IF EXISTS workforce_pro;
CREATE DATABASE workforce_pro;
USE workforce_pro;

-- ─── 1. DEPARTMENTS ────────────────────────────────────────
CREATE TABLE departments (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ─── 2. EMPLOYEES ──────────────────────────────────────────
CREATE TABLE employees (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL UNIQUE,
    phone         VARCHAR(20)  NOT NULL,
    department_id INT,
    position      VARCHAR(100),
    salary        DECIMAL(12,2) DEFAULT 0,
    hire_date     DATE,
    status        ENUM('Active','Inactive') DEFAULT 'Active',
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
);


CREATE TABLE users (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    email       VARCHAR(150) NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,  -- bcrypt hash
    role        ENUM('admin','employee') NOT NULL DEFAULT 'employee',
    employee_id INT DEFAULT NULL,       -- NULL for admin
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);

-- ─── 4. LEAVE REQUESTS ─────────────────────────────────────
CREATE TABLE leave_requests (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    leave_type  ENUM('Casual Leave','Sick Leave','Earned Leave','Emergency Leave') NOT NULL,
    from_date   DATE NOT NULL,
    to_date     DATE NOT NULL,
    reason      TEXT NOT NULL,
    status      ENUM('Pending','Approved','Rejected') DEFAULT 'Pending',
    reviewed_by INT DEFAULT NULL,   -- admin user id
    reviewed_at TIMESTAMP NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);

-- ─── 5. ANNOUNCEMENTS ──────────────────────────────────────
CREATE TABLE announcements (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    title      VARCHAR(200) NOT NULL,
    message    TEXT NOT NULL,
    category   ENUM('General','Holiday','Policy','Event','Urgent') DEFAULT 'General',
    priority   ENUM('Normal','High','Critical') DEFAULT 'Normal',
    posted_by  INT NOT NULL,   -- admin user id
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ─── 6. PAYROLL ────────────────────────────────────────────
CREATE TABLE payroll (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    employee_id   INT NOT NULL,
    month         VARCHAR(7) NOT NULL,   -- format: YYYY-MM
    gross_salary  DECIMAL(12,2) NOT NULL,
    basic         DECIMAL(12,2) NOT NULL,
    hra           DECIMAL(12,2) NOT NULL,
    da            DECIMAL(12,2) NOT NULL,
    pf_deduction  DECIMAL(12,2) NOT NULL,
    tax_deduction DECIMAL(12,2) NOT NULL,
    net_salary    DECIMAL(12,2) NOT NULL,
    generated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_emp_month (employee_id, month),
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);

-- ============================================================
-- SEED DATA
-- ============================================================

-- Departments
INSERT INTO departments (name) VALUES
('Engineering'),
('Marketing'),
('Human Resources'),
('Finance'),
('Sales'),
('Design');

-- Employees (phone is used as initial password)
INSERT INTO employees (name, email, phone, department_id, position, salary, hire_date, status) VALUES
('Arjun Sharma',  'arjun@company.com',   '9876543210', 1, 'Software Engineer',    75000, '2022-03-15', 'Active'),
('Priya Nair',    'priya@company.com',   '9812345678', 2, 'Marketing Manager',    65000, '2021-07-01', 'Active'),
('Rahul Verma',   'rahul@company.com',   '9898765432', 3, 'HR Specialist',        55000, '2023-01-10', 'Active'),
('Sneha Iyer',    'sneha@company.com',   '9845123456', 4, 'Financial Analyst',    70000, '2020-11-20', 'Active'),
('Karthik Raj',   'karthik@company.com', '9867890123', 5, 'Sales Executive',      50000, '2022-08-05', 'Active'),
('Divya Menon',   'divya@company.com',   '9834567890', 6, 'UI/UX Designer',       68000, '2021-05-15', 'Inactive');

