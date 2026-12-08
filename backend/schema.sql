-- RentMate - Student Rental Sharing Platform
-- MySQL 8+ Compatible Database Schema

CREATE DATABASE IF NOT EXISTS rentmate CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE rentmate;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    phone VARCHAR(24) NOT NULL UNIQUE,
    student_id_number VARCHAR(64) NOT NULL UNIQUE,
    institution_info VARCHAR(160) DEFAULT '',
    department VARCHAR(120) DEFAULT '',
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
    account_status ENUM('pending_verification', 'verified', 'suspended', 'deactivated') NOT NULL DEFAULT 'pending_verification',
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
    aadhaar_masked VARCHAR(20) DEFAULT '',
    aadhaar_hash VARCHAR(64) UNIQUE,
    aadhaar_verified BOOLEAN NOT NULL DEFAULT FALSE,
    aadhaar_doc TEXT,
    aadhaar_otp VARCHAR(16),
    aadhaar_otp_expires_at DATETIME,
    aadhaar_verified_at DATETIME,
    reset_code VARCHAR(32),
    reset_code_expires_at DATETIME,
    student_id_status ENUM('not_submitted', 'pending', 'approved', 'rejected') NOT NULL DEFAULT 'not_submitted',
    student_id_doc TEXT,
    student_id_notes VARCHAR(255) DEFAULT '',
    email_code VARCHAR(32),
    phone_otp VARCHAR(16),
    otp_expires_at DATETIME,
    violation_count INT NOT NULL DEFAULT 0,
    rating_avg DECIMAL(3,2) NOT NULL DEFAULT 0.00,
    rating_count INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    slug VARCHAR(80) NOT NULL UNIQUE,
    description VARCHAR(255) DEFAULT '',
    icon VARCHAR(64) DEFAULT 'bi-box-seam',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    owner_id INT NOT NULL,
    category_id INT NOT NULL,
    name VARCHAR(140) NOT NULL,
    description TEXT NOT NULL,
    daily_price DECIMAL(10,2) NOT NULL,
    security_deposit DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    condition_status ENUM('New', 'Like New', 'Good', 'Fair') NOT NULL DEFAULT 'Good',
    availability_status ENUM('available', 'rented', 'unavailable', 'removed') NOT NULL DEFAULT 'available',
    approval_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    approval_note TEXT,
    approved_at DATETIME,
    pickup_location VARCHAR(160) DEFAULT '',
    images_json TEXT NOT NULL,
    rating_avg DECIMAL(3,2) NOT NULL DEFAULT 0.00,
    rating_count INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS rental_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL,
    renter_id INT NOT NULL,
    owner_id INT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    days_count INT NOT NULL,
    daily_price_snapshot DECIMAL(10,2) NOT NULL,
    total_rental_amount DECIMAL(10,2) NOT NULL,
    security_deposit_amount DECIMAL(10,2) NOT NULL,
    status ENUM('pending', 'accepted', 'rejected', 'active', 'returned', 'completed', 'cancelled', 'disputed') NOT NULL DEFAULT 'pending',
    renter_message TEXT,
    owner_decision_note TEXT,
    agreement_code VARCHAR(40) NOT NULL UNIQUE,
    renter_agreed BOOLEAN NOT NULL DEFAULT FALSE,
    owner_agreed BOOLEAN NOT NULL DEFAULT FALSE,
    agreed_at DATETIME,
    handover_condition_notes TEXT,
    handover_recorded_at DATETIME,
    return_condition_notes TEXT,
    return_recorded_at DATETIME,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
    FOREIGN KEY (renter_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    rental_id INT NOT NULL,
    payer_id INT NOT NULL,
    payee_id INT,
    txn_type ENUM('rental_payment', 'deposit_hold', 'deposit_refund', 'damage_deduction') NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    status ENUM('completed', 'held', 'refunded', 'deducted') NOT NULL DEFAULT 'completed',
    reference_code VARCHAR(48) NOT NULL UNIQUE,
    notes VARCHAR(255) DEFAULT '',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (rental_id) REFERENCES rental_requests(id) ON DELETE CASCADE,
    FOREIGN KEY (payer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (payee_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT,
    rental_id INT,
    sender_id INT NOT NULL,
    receiver_id INT NOT NULL,
    body TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE SET NULL,
    FOREIGN KEY (rental_id) REFERENCES rental_requests(id) ON DELETE SET NULL,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    rental_id INT NOT NULL,
    item_id INT NOT NULL,
    reviewer_id INT NOT NULL,
    target_user_id INT NOT NULL,
    review_type ENUM('renter_to_item', 'owner_to_renter') NOT NULL,
    rating INT NOT NULL,
    comment TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (rental_id) REFERENCES rental_requests(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
    FOREIGN KEY (reviewer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS disputes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    rental_id INT NOT NULL,
    reporter_id INT NOT NULL,
    against_user_id INT NOT NULL,
    issue_type ENUM('damage', 'lost_item', 'unreturned', 'deposit_dispute', 'other') NOT NULL,
    description TEXT NOT NULL,
    claimed_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    status ENUM('open', 'under_review', 'resolved', 'dismissed') NOT NULL DEFAULT 'open',
    resolution_note TEXT,
    resolved_deduction DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    resolved_by INT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at DATETIME,
    FOREIGN KEY (rental_id) REFERENCES rental_requests(id) ON DELETE CASCADE,
    FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (against_user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    reporter_id INT NOT NULL,
    target_type ENUM('user', 'item') NOT NULL,
    target_user_id INT,
    target_item_id INT,
    reason VARCHAR(120) NOT NULL,
    details TEXT NOT NULL,
    status ENUM('open', 'reviewing', 'action_taken', 'dismissed') NOT NULL DEFAULT 'open',
    admin_action_note TEXT,
    reviewed_by INT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at DATETIME,
    FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (target_item_id) REFERENCES items(id) ON DELETE SET NULL,
    FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    kind ENUM('return_reminder', 'rental_update', 'verification', 'message', 'dispute', 'system') NOT NULL DEFAULT 'system',
    title VARCHAR(160) NOT NULL,
    body TEXT NOT NULL,
    link VARCHAR(160) DEFAULT '',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
