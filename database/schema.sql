-- CX Issue Tracking System additive bootstrap schema, MySQL 8.0+
-- Reconstructed for this milestone because the starter schema contained no approved DDL.
-- Non-destructive: CREATE DATABASE/TABLE IF NOT EXISTS only; does not drop or alter existing data.
-- Review existing objects before applying. Existing tables are never structurally migrated by this script.

CREATE DATABASE IF NOT EXISTS cx_issue_tracking
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE cx_issue_tracking;

CREATE TABLE IF NOT EXISTS roles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(40) NOT NULL,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(254) NOT NULL,
  name VARCHAR(160) NOT NULL,
  password VARCHAR(255) NOT NULL,
  role_id INT UNSIGNED NOT NULL,
  status ENUM('Active','Inactive') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY ix_users_role_status (role_id, status),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS projects (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(160) NOT NULL,
  code VARCHAR(40) NOT NULL,
  description TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_projects_code (code), KEY ix_projects_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS customers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(254) NULL,
  phone VARCHAR(40) NULL,
  address VARCHAR(500) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_customers_phone (phone), KEY ix_customers_name (full_name), KEY ix_customers_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS apartments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  project_id INT UNSIGNED NOT NULL,
  unit_number VARCHAR(40) NOT NULL,
  building_name VARCHAR(120) NULL,
  floor_label VARCHAR(40) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_apartments_project_unit (project_id, unit_number),
  CONSTRAINT fk_apartments_project FOREIGN KEY (project_id) REFERENCES projects(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS customer_apartments (
  customer_id INT UNSIGNED NOT NULL,
  apartment_id INT UNSIGNED NOT NULL,
  relationship_type VARCHAR(40) NOT NULL DEFAULT 'Owner',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (customer_id, apartment_id),
  CONSTRAINT fk_customer_apartments_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_customer_apartments_apartment FOREIGN KEY (apartment_id) REFERENCES apartments(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS issue_categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(255) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_issue_categories_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS issue_subcategories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(255) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_issue_subcategories_category_name (category_id, name),
  CONSTRAINT fk_issue_subcategories_category FOREIGN KEY (category_id) REFERENCES issue_categories(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS issues (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  issue_number VARCHAR(32) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  project_id INT UNSIGNED NOT NULL,
  customer_id INT UNSIGNED NULL,
  apartment_id INT UNSIGNED NULL,
  category_id INT UNSIGNED NOT NULL,
  subcategory_id INT UNSIGNED NULL,
  priority ENUM('Low','Medium','High','Critical') NOT NULL DEFAULT 'Medium',
  status ENUM('Open','In Progress','Waiting for Customer','Resolved','Closed','Overdue') NOT NULL DEFAULT 'Open',
  issue_date DATE NOT NULL,
  next_followup_date DATE NULL,
  assigned_to INT UNSIGNED NULL,
  created_by INT UNSIGNED NOT NULL,
  due_at DATETIME NULL,
  resolved_at DATETIME NULL,
  closed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_issues_number (issue_number),
  KEY ix_issues_status_due (status, due_at), KEY ix_issues_assigned (assigned_to, status),
  KEY ix_issues_followup_status (next_followup_date,status),
  CONSTRAINT fk_issues_project FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_issues_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_issues_apartment FOREIGN KEY (apartment_id) REFERENCES apartments(id),
  CONSTRAINT fk_issues_category FOREIGN KEY (category_id) REFERENCES issue_categories(id),
  CONSTRAINT fk_issues_subcategory FOREIGN KEY (subcategory_id) REFERENCES issue_subcategories(id),
  CONSTRAINT fk_issues_assignee FOREIGN KEY (assigned_to) REFERENCES users(id),
  CONSTRAINT fk_issues_creator FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS issue_followups (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  issue_id INT UNSIGNED NOT NULL,
  created_by INT UNSIGNED NOT NULL,
  followup_at DATETIME NOT NULL,
  notes TEXT NOT NULL,
  status ENUM('Completed','Waiting for Customer','Pending') NOT NULL DEFAULT 'Completed',
  next_followup_date DATE NULL,
  next_action VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id), KEY ix_issue_followups_issue_time (issue_id, followup_at),
  CONSTRAINT fk_issue_followups_issue FOREIGN KEY (issue_id) REFERENCES issues(id),
  CONSTRAINT fk_issue_followups_user FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS issue_activity_logs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  issue_id INT UNSIGNED NOT NULL,
  actor_user_id INT UNSIGNED NOT NULL,
  action VARCHAR(80) NOT NULL,
  old_value JSON NULL,
  new_value JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id), KEY ix_issue_activity_issue_time (issue_id, created_at),
  CONSTRAINT fk_issue_activity_issue FOREIGN KEY (issue_id) REFERENCES issues(id),
  CONSTRAINT fk_issue_activity_user FOREIGN KEY (actor_user_id) REFERENCES users(id)
) ENGINE=InnoDB;

-- Concurrency-safe yearly issue number counter (allocated under transaction/row lock).
CREATE TABLE IF NOT EXISTS issue_number_counters (
  issue_year SMALLINT UNSIGNED NOT NULL,
  last_number INT UNSIGNED NOT NULL,
  PRIMARY KEY (issue_year)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_password_reset_token_hash (token_hash),
  KEY ix_password_reset_user_expiry (user_id, expires_at),
  CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

-- express-mysql-session compatible store. The application has auto-creation disabled.
CREATE TABLE IF NOT EXISTS sessions (
  session_id VARCHAR(128) COLLATE utf8mb4_bin NOT NULL,
  expires INT UNSIGNED NOT NULL,
  data MEDIUMTEXT COLLATE utf8mb4_bin,
  PRIMARY KEY (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- Seed canonical role names idempotently. Existing role IDs are retained.
INSERT IGNORE INTO roles (name, description) VALUES
  ('Admin', 'System and user administration'),
  ('CX Employee', 'Create and manage assigned customer experience issues'),
  ('CX Manager', 'Monitor and manage customer experience issues'),
  ('Management', 'Read-only dashboards and reports');
