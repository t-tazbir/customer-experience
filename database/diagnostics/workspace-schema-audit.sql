-- Read-only CX workspace schema audit. Run against the target database before
-- considering migration 003. This script does not modify any database objects.
SELECT DATABASE() AS selected_database;

SELECT TABLE_NAME, TABLE_TYPE
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'users','roles','projects','customers','apartments','customer_apartments',
    'issue_categories','issue_subcategories','issues','issue_followups',
    'issue_activity_logs','issue_number_counters','password_reset_tokens','sessions'
  )
ORDER BY TABLE_NAME;

SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, COLUMN_KEY, EXTRA
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'users','roles','projects','customers','apartments','customer_apartments',
    'issue_categories','issue_subcategories','issues','issue_followups',
    'issue_activity_logs','issue_number_counters','password_reset_tokens','sessions'
  )
ORDER BY TABLE_NAME, ORDINAL_POSITION;

SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'users','roles','projects','customers','apartments','customer_apartments',
    'issue_categories','issue_subcategories','issues','issue_followups',
    'issue_activity_logs','issue_number_counters','password_reset_tokens','sessions'
  )
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;

SELECT TABLE_NAME, CONSTRAINT_NAME, CONSTRAINT_TYPE
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'users','roles','projects','customers','apartments','customer_apartments',
    'issue_categories','issue_subcategories','issues','issue_followups',
    'issue_activity_logs','issue_number_counters','password_reset_tokens','sessions'
  )
ORDER BY TABLE_NAME, CONSTRAINT_TYPE, CONSTRAINT_NAME;

-- Existing duplicates that could prevent the unique customer phone index.
SELECT phone, COUNT(*) AS duplicate_count
FROM customers
WHERE phone IS NOT NULL AND phone <> ''
GROUP BY phone
HAVING COUNT(*) > 1
ORDER BY duplicate_count DESC, phone;
