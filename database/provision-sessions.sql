-- Provision persistent sessions for express-mysql-session 3.0.3.
-- Safe to apply to an existing database: creates the database/table only when absent.
-- Never drops, truncates, alters, or recreates an existing table.

CREATE DATABASE IF NOT EXISTS cx_issue_tracking
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE cx_issue_tracking;

CREATE TABLE IF NOT EXISTS `sessions` (
  `session_id` varchar(128) COLLATE utf8mb4_bin NOT NULL,
  `expires` int(11) unsigned NOT NULL,
  `data` mediumtext COLLATE utf8mb4_bin,
  PRIMARY KEY (`session_id`)
) ENGINE=InnoDB;
