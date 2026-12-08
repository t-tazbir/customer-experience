-- CX Employee workspace additive migration (MySQL 8).
-- Back up/review the target schema first. This migration adds columns/tables and relaxes
-- the issue customer requirement for project-wide issues; it does not drop data or tables.
-- Apply once, before deploying the Milestone 3 API.
USE cx_issue_tracking;

ALTER TABLE customers
  ADD COLUMN address VARCHAR(500) NULL AFTER phone,
  ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER address;

-- Stop duplicate normalized mobile values going forward. Check existing phone values
-- for duplicates before applying; the migration intentionally does not merge records.
ALTER TABLE customers ADD UNIQUE KEY uq_customers_phone (phone);

ALTER TABLE apartments ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER floor_label;

ALTER TABLE issues
  MODIFY COLUMN customer_id INT UNSIGNED NULL,
  MODIFY COLUMN status ENUM('Open','In Progress','Waiting for Customer','Resolved','Closed','Overdue') NOT NULL DEFAULT 'Open',
  ADD COLUMN issue_date DATE NULL AFTER status,
  ADD COLUMN next_followup_date DATE NULL AFTER issue_date;

UPDATE issues SET issue_date = DATE(created_at) WHERE issue_date IS NULL;

ALTER TABLE issues MODIFY COLUMN issue_date DATE NOT NULL;
ALTER TABLE issues ADD KEY ix_issues_followup_status (next_followup_date,status);

ALTER TABLE issue_followups
  ADD COLUMN status ENUM('Completed','Waiting for Customer','Pending') NOT NULL DEFAULT 'Completed' AFTER notes,
  ADD COLUMN next_followup_date DATE NULL AFTER status;

CREATE TABLE IF NOT EXISTS issue_number_counters (
  issue_year SMALLINT UNSIGNED NOT NULL,
  last_number INT UNSIGNED NOT NULL,
  PRIMARY KEY (issue_year)
) ENGINE=InnoDB;

INSERT INTO issue_number_counters (issue_year,last_number)
SELECT CAST(SUBSTRING(issue_number,4,4) AS UNSIGNED),
       MAX(CAST(SUBSTRING_INDEX(issue_number,'-',-1) AS UNSIGNED))
FROM issues
WHERE issue_number REGEXP '^CX-[0-9]{4}-[0-9]{5}$'
GROUP BY CAST(SUBSTRING(issue_number,4,4) AS UNSIGNED)
ON DUPLICATE KEY UPDATE last_number=GREATEST(last_number,VALUES(last_number));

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
