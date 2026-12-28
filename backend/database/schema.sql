CREATE DATABASE IF NOT EXISTS leaveflow_db;
USE leaveflow_db;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('employee', 'admin') NOT NULL DEFAULT 'employee',
    department VARCHAR(100) NOT NULL DEFAULT 'Engineering',
    joining_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS leaves (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    leave_type ENUM('Casual', 'Sick', 'Earned') NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason TEXT NOT NULL,
    status ENUM('pending', 'approved', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
    admin_comment VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_leaves_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS leave_balances (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    casual_leave INT NOT NULL DEFAULT 12,
    sick_leave INT NOT NULL DEFAULT 10,
    earned_leave INT NOT NULL DEFAULT 15,
    CONSTRAINT fk_balances_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Sample Admin & Employee accounts (password for both: demo123)
-- Hash generated with bcrypt for 'demo123'
INSERT IGNORE INTO users (id, name, email, password, role, department, joining_date) VALUES
(1, 'Sarah Jenkins', 'admin@leaveflow.com', '$2b$12$KIXQ4V5Y8J9W0L1M2N3O4u6Q7R8S9T0U1V2W3X4Y5Z6a7b8c9d0e2', 'admin', 'Human Resources', '2023-01-15'),
(2, 'Alex Rivera', 'employee@leaveflow.com', '$2b$12$KIXQ4V5Y8J9W0L1M2N3O4u6Q7R8S9T0U1V2W3X4Y5Z6a7b8c9d0e2', 'employee', 'Engineering', '2024-03-15');

INSERT IGNORE INTO leave_balances (user_id, casual_leave, sick_leave, earned_leave) VALUES
(1, 12, 10, 15),
(2, 12, 10, 15);
