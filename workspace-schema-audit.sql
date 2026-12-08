-- CX Issue Tracking System read-only schema audit (MySQL 8.0+).
-- Target database: cx_issue_tracking. This file contains SELECT statements only.
-- All details come from INFORMATION_SCHEMA; no application table rows or values are read.
-- InnoDB TABLE_ROWS values below are estimates, not exact counts.

-- 1. Confirm that the required database exists and show the connection's selection.
SELECT DATABASE() AS currently_selected_database;
SELECT expected.expected_name AS required_database,
       CASE WHEN s.SCHEMA_NAME IS NULL THEN 'MISSING' ELSE 'PRESENT' END AS database_status
FROM (SELECT 'cx_issue_tracking' AS expected_name) AS expected
LEFT JOIN information_schema.SCHEMATA AS s
  ON s.SCHEMA_NAME = expected.expected_name;

-- 2. Compare required table names with the installed database. estimated_rows is approximate.
SELECT expected.table_name,
       CASE WHEN t.TABLE_NAME IS NULL THEN 'MISSING' ELSE 'PRESENT' END AS table_status,
       t.ENGINE,
       t.TABLE_COLLATION,
       t.TABLE_ROWS AS estimated_rows
FROM (
  SELECT 'roles' AS table_name UNION ALL SELECT 'users' UNION ALL
  SELECT 'projects' UNION ALL SELECT 'customers' UNION ALL
  SELECT 'apartments' UNION ALL SELECT 'customer_apartments' UNION ALL
  SELECT 'issue_categories' UNION ALL SELECT 'issue_subcategories' UNION ALL
  SELECT 'issues' UNION ALL SELECT 'issue_followups' UNION ALL
  SELECT 'issue_activity_logs' UNION ALL SELECT 'issue_number_counters' UNION ALL
  SELECT 'password_reset_tokens' UNION ALL SELECT 'sessions'
) AS expected
LEFT JOIN information_schema.TABLES AS t
  ON t.TABLE_SCHEMA = 'cx_issue_tracking'
 AND t.TABLE_NAME = expected.table_name
ORDER BY expected.table_name;

-- 3. Compare required columns, column types, and NULL constraints against the
-- final definitions in database/schema.sql and migration 003.
SELECT expected.table_name,
       expected.column_name,
       expected.column_type AS expected_column_type,
       expected.is_nullable AS expected_nullable,
       c.COLUMN_TYPE AS actual_column_type,
       c.IS_NULLABLE AS actual_nullable,
       c.COLUMN_DEFAULT AS actual_default,
       CASE
         WHEN c.COLUMN_NAME IS NULL THEN 'MISSING COLUMN'
         WHEN LOWER(c.COLUMN_TYPE) <> LOWER(expected.column_type) THEN 'TYPE MISMATCH'
         WHEN c.IS_NULLABLE <> expected.is_nullable THEN 'NULLABILITY MISMATCH'
         ELSE 'MATCH'
       END AS audit_status
FROM JSON_TABLE(
  '[
    {"table":"roles","column":"id","type":"int unsigned","nullable":"NO"},
    {"table":"roles","column":"name","type":"varchar(40)","nullable":"NO"},
    {"table":"roles","column":"description","type":"varchar(255)","nullable":"YES"},
    {"table":"roles","column":"created_at","type":"timestamp","nullable":"NO"},
    {"table":"roles","column":"updated_at","type":"timestamp","nullable":"NO"},
    {"table":"users","column":"id","type":"int unsigned","nullable":"NO"},
    {"table":"users","column":"email","type":"varchar(254)","nullable":"NO"},
    {"table":"users","column":"name","type":"varchar(160)","nullable":"NO"},
    {"table":"users","column":"password","type":"varchar(255)","nullable":"NO"},
    {"table":"users","column":"role_id","type":"int unsigned","nullable":"NO"},
    {"table":"users","column":"status","type":"enum(\u0027Active\u0027,\u0027Inactive\u0027)","nullable":"NO"},
    {"table":"users","column":"created_at","type":"timestamp","nullable":"NO"},
    {"table":"users","column":"updated_at","type":"timestamp","nullable":"NO"},
    {"table":"projects","column":"id","type":"int unsigned","nullable":"NO"},
    {"table":"projects","column":"name","type":"varchar(160)","nullable":"NO"},
    {"table":"projects","column":"code","type":"varchar(40)","nullable":"NO"},
    {"table":"projects","column":"description","type":"text","nullable":"YES"},
    {"table":"projects","column":"is_active","type":"tinyint(1)","nullable":"NO"},
    {"table":"projects","column":"created_at","type":"timestamp","nullable":"NO"},
    {"table":"projects","column":"updated_at","type":"timestamp","nullable":"NO"},
    {"table":"customers","column":"id","type":"int unsigned","nullable":"NO"},
    {"table":"customers","column":"full_name","type":"varchar(160)","nullable":"NO"},
    {"table":"customers","column":"email","type":"varchar(254)","nullable":"YES"},
    {"table":"customers","column":"phone","type":"varchar(40)","nullable":"YES"},
    {"table":"customers","column":"address","type":"varchar(500)","nullable":"YES"},
    {"table":"customers","column":"is_active","type":"tinyint(1)","nullable":"NO"},
    {"table":"customers","column":"created_at","type":"timestamp","nullable":"NO"},
    {"table":"customers","column":"updated_at","type":"timestamp","nullable":"NO"},
    {"table":"apartments","column":"id","type":"int unsigned","nullable":"NO"},
    {"table":"apartments","column":"project_id","type":"int unsigned","nullable":"NO"},
    {"table":"apartments","column":"unit_number","type":"varchar(40)","nullable":"NO"},
    {"table":"apartments","column":"building_name","type":"varchar(120)","nullable":"YES"},
    {"table":"apartments","column":"floor_label","type":"varchar(40)","nullable":"YES"},
    {"table":"apartments","column":"is_active","type":"tinyint(1)","nullable":"NO"},
    {"table":"apartments","column":"created_at","type":"timestamp","nullable":"NO"},
    {"table":"apartments","column":"updated_at","type":"timestamp","nullable":"NO"},
    {"table":"customer_apartments","column":"customer_id","type":"int unsigned","nullable":"NO"},
    {"table":"customer_apartments","column":"apartment_id","type":"int unsigned","nullable":"NO"},
    {"table":"customer_apartments","column":"relationship_type","type":"varchar(40)","nullable":"NO"},
    {"table":"customer_apartments","column":"created_at","type":"timestamp","nullable":"NO"},
    {"table":"issue_categories","column":"id","type":"int unsigned","nullable":"NO"},
    {"table":"issue_categories","column":"name","type":"varchar(120)","nullable":"NO"},
    {"table":"issue_categories","column":"description","type":"varchar(255)","nullable":"YES"},
    {"table":"issue_categories","column":"is_active","type":"tinyint(1)","nullable":"NO"},
    {"table":"issue_categories","column":"created_at","type":"timestamp","nullable":"NO"},
    {"table":"issue_categories","column":"updated_at","type":"timestamp","nullable":"NO"},
    {"table":"issue_subcategories","column":"id","type":"int unsigned","nullable":"NO"},
    {"table":"issue_subcategories","column":"category_id","type":"int unsigned","nullable":"NO"},
    {"table":"issue_subcategories","column":"name","type":"varchar(120)","nullable":"NO"},
    {"table":"issue_subcategories","column":"description","type":"varchar(255)","nullable":"YES"},
    {"table":"issue_subcategories","column":"is_active","type":"tinyint(1)","nullable":"NO"},
    {"table":"issue_subcategories","column":"created_at","type":"timestamp","nullable":"NO"},
    {"table":"issue_subcategories","column":"updated_at","type":"timestamp","nullable":"NO"},
    {"table":"issues","column":"id","type":"int unsigned","nullable":"NO"},
    {"table":"issues","column":"issue_number","type":"varchar(32)","nullable":"NO"},
    {"table":"issues","column":"title","type":"varchar(200)","nullable":"NO"},
    {"table":"issues","column":"description","type":"text","nullable":"NO"},
    {"table":"issues","column":"project_id","type":"int unsigned","nullable":"NO"},
    {"table":"issues","column":"customer_id","type":"int unsigned","nullable":"YES"},
    {"table":"issues","column":"apartment_id","type":"int unsigned","nullable":"YES"},
    {"table":"issues","column":"category_id","type":"int unsigned","nullable":"NO"},
    {"table":"issues","column":"subcategory_id","type":"int unsigned","nullable":"YES"},
    {"table":"issues","column":"priority","type":"enum(\u0027Low\u0027,\u0027Medium\u0027,\u0027High\u0027,\u0027Critical\u0027)","nullable":"NO"},
    {"table":"issues","column":"status","type":"enum(\u0027Open\u0027,\u0027In Progress\u0027,\u0027Waiting for Customer\u0027,\u0027Resolved\u0027,\u0027Closed\u0027,\u0027Overdue\u0027)","nullable":"NO"},
    {"table":"issues","column":"issue_date","type":"date","nullable":"NO"},
    {"table":"issues","column":"next_followup_date","type":"date","nullable":"YES"},
    {"table":"issues","column":"assigned_to","type":"int unsigned","nullable":"YES"},
    {"table":"issues","column":"created_by","type":"int unsigned","nullable":"NO"},
    {"table":"issues","column":"due_at","type":"datetime","nullable":"YES"},
    {"table":"issues","column":"resolved_at","type":"datetime","nullable":"YES"},
    {"table":"issues","column":"closed_at","type":"datetime","nullable":"YES"},
    {"table":"issues","column":"created_at","type":"timestamp","nullable":"NO"},
    {"table":"issues","column":"updated_at","type":"timestamp","nullable":"NO"},
    {"table":"issue_followups","column":"id","type":"int unsigned","nullable":"NO"},
    {"table":"issue_followups","column":"issue_id","type":"int unsigned","nullable":"NO"},
    {"table":"issue_followups","column":"created_by","type":"int unsigned","nullable":"NO"},
    {"table":"issue_followups","column":"followup_at","type":"datetime","nullable":"NO"},
    {"table":"issue_followups","column":"notes","type":"text","nullable":"NO"},
    {"table":"issue_followups","column":"status","type":"enum(\u0027Completed\u0027,\u0027Waiting for Customer\u0027,\u0027Pending\u0027)","nullable":"NO"},
    {"table":"issue_followups","column":"next_followup_date","type":"date","nullable":"YES"},
    {"table":"issue_followups","column":"next_action","type":"varchar(500)","nullable":"YES"},
    {"table":"issue_followups","column":"created_at","type":"timestamp","nullable":"NO"},
    {"table":"issue_activity_logs","column":"id","type":"int unsigned","nullable":"NO"},
    {"table":"issue_activity_logs","column":"issue_id","type":"int unsigned","nullable":"NO"},
    {"table":"issue_activity_logs","column":"actor_user_id","type":"int unsigned","nullable":"NO"},
    {"table":"issue_activity_logs","column":"action","type":"varchar(80)","nullable":"NO"},
    {"table":"issue_activity_logs","column":"old_value","type":"json","nullable":"YES"},
    {"table":"issue_activity_logs","column":"new_value","type":"json","nullable":"YES"},
    {"table":"issue_activity_logs","column":"created_at","type":"timestamp","nullable":"NO"},
    {"table":"issue_number_counters","column":"issue_year","type":"smallint unsigned","nullable":"NO"},
    {"table":"issue_number_counters","column":"last_number","type":"int unsigned","nullable":"NO"},
    {"table":"password_reset_tokens","column":"id","type":"bigint unsigned","nullable":"NO"},
    {"table":"password_reset_tokens","column":"user_id","type":"int unsigned","nullable":"NO"},
    {"table":"password_reset_tokens","column":"token_hash","type":"char(64)","nullable":"NO"},
    {"table":"password_reset_tokens","column":"expires_at","type":"datetime","nullable":"NO"},
    {"table":"password_reset_tokens","column":"used_at","type":"datetime","nullable":"YES"},
    {"table":"password_reset_tokens","column":"created_at","type":"timestamp","nullable":"NO"},
    {"table":"sessions","column":"session_id","type":"varchar(128)","nullable":"NO"},
    {"table":"sessions","column":"expires","type":"int unsigned","nullable":"NO"},
    {"table":"sessions","column":"data","type":"mediumtext","nullable":"YES"}
  ]', '$[*]' COLUMNS (
    table_name VARCHAR(64) PATH '$.table',
    column_name VARCHAR(64) PATH '$.column',
    column_type VARCHAR(255) PATH '$.type',
    is_nullable VARCHAR(3) PATH '$.nullable'
  )
) AS expected
LEFT JOIN information_schema.COLUMNS AS c
  ON c.TABLE_SCHEMA = 'cx_issue_tracking'
 AND c.TABLE_NAME = expected.table_name
 AND c.COLUMN_NAME = expected.column_name
ORDER BY expected.table_name, expected.column_name;

-- 4. Show actual primary, unique, and normal indexes, including ordered column composition.
SELECT s.TABLE_NAME AS table_name,
       s.INDEX_NAME AS index_name,
       CASE
         WHEN s.INDEX_NAME = 'PRIMARY' THEN 'PRIMARY KEY'
         WHEN s.NON_UNIQUE = 0 THEN 'UNIQUE INDEX'
         ELSE 'NORMAL INDEX'
       END AS index_kind,
       GROUP_CONCAT(s.COLUMN_NAME ORDER BY s.SEQ_IN_INDEX SEPARATOR ', ') AS indexed_columns,
       MAX(s.NON_UNIQUE) AS non_unique
FROM information_schema.STATISTICS AS s
WHERE s.TABLE_SCHEMA = 'cx_issue_tracking'
  AND s.TABLE_NAME IN (
    'roles','users','projects','customers','apartments','customer_apartments',
    'issue_categories','issue_subcategories','issues','issue_followups',
    'issue_activity_logs','issue_number_counters','password_reset_tokens','sessions'
  )
GROUP BY s.TABLE_NAME, s.INDEX_NAME
ORDER BY s.TABLE_NAME, index_kind, s.INDEX_NAME;

-- Compare required index names, kinds, and column order with schema.sql / migration 003.
SELECT e.table_name, e.index_name, e.index_kind,
       e.indexed_columns AS expected_columns,
       a.indexed_columns AS actual_columns,
       CASE
         WHEN a.index_name IS NULL THEN 'MISSING INDEX'
         WHEN e.index_kind <> a.index_kind THEN 'INDEX KIND MISMATCH'
         WHEN LOWER(e.indexed_columns) <> LOWER(a.indexed_columns) THEN 'INDEX COLUMNS MISMATCH'
         ELSE 'MATCH'
       END AS audit_status
FROM JSON_TABLE(
  '[
    {"table":"roles","index":"PRIMARY","kind":"PRIMARY KEY","columns":"id"},
    {"table":"roles","index":"uq_roles_name","kind":"UNIQUE INDEX","columns":"name"},
    {"table":"users","index":"PRIMARY","kind":"PRIMARY KEY","columns":"id"},
    {"table":"users","index":"uq_users_email","kind":"UNIQUE INDEX","columns":"email"},
    {"table":"users","index":"ix_users_role_status","kind":"NORMAL INDEX","columns":"role_id, status"},
    {"table":"projects","index":"PRIMARY","kind":"PRIMARY KEY","columns":"id"},
    {"table":"projects","index":"uq_projects_code","kind":"UNIQUE INDEX","columns":"code"},
    {"table":"projects","index":"ix_projects_name","kind":"NORMAL INDEX","columns":"name"},
    {"table":"customers","index":"PRIMARY","kind":"PRIMARY KEY","columns":"id"},
    {"table":"customers","index":"uq_customers_phone","kind":"UNIQUE INDEX","columns":"phone"},
    {"table":"customers","index":"ix_customers_name","kind":"NORMAL INDEX","columns":"full_name"},
    {"table":"customers","index":"ix_customers_email","kind":"NORMAL INDEX","columns":"email"},
    {"table":"apartments","index":"PRIMARY","kind":"PRIMARY KEY","columns":"id"},
    {"table":"apartments","index":"uq_apartments_project_unit","kind":"UNIQUE INDEX","columns":"project_id, unit_number"},
    {"table":"customer_apartments","index":"PRIMARY","kind":"PRIMARY KEY","columns":"customer_id, apartment_id"},
    {"table":"issue_categories","index":"PRIMARY","kind":"PRIMARY KEY","columns":"id"},
    {"table":"issue_categories","index":"uq_issue_categories_name","kind":"UNIQUE INDEX","columns":"name"},
    {"table":"issue_subcategories","index":"PRIMARY","kind":"PRIMARY KEY","columns":"id"},
    {"table":"issue_subcategories","index":"uq_issue_subcategories_category_name","kind":"UNIQUE INDEX","columns":"category_id, name"},
    {"table":"issues","index":"PRIMARY","kind":"PRIMARY KEY","columns":"id"},
    {"table":"issues","index":"uq_issues_number","kind":"UNIQUE INDEX","columns":"issue_number"},
    {"table":"issues","index":"ix_issues_status_due","kind":"NORMAL INDEX","columns":"status, due_at"},
    {"table":"issues","index":"ix_issues_assigned","kind":"NORMAL INDEX","columns":"assigned_to, status"},
    {"table":"issues","index":"ix_issues_followup_status","kind":"NORMAL INDEX","columns":"next_followup_date, status"},
    {"table":"issue_followups","index":"PRIMARY","kind":"PRIMARY KEY","columns":"id"},
    {"table":"issue_followups","index":"ix_issue_followups_issue_time","kind":"NORMAL INDEX","columns":"issue_id, followup_at"},
    {"table":"issue_activity_logs","index":"PRIMARY","kind":"PRIMARY KEY","columns":"id"},
    {"table":"issue_activity_logs","index":"ix_issue_activity_issue_time","kind":"NORMAL INDEX","columns":"issue_id, created_at"},
    {"table":"issue_number_counters","index":"PRIMARY","kind":"PRIMARY KEY","columns":"issue_year"},
    {"table":"password_reset_tokens","index":"PRIMARY","kind":"PRIMARY KEY","columns":"id"},
    {"table":"password_reset_tokens","index":"uq_password_reset_token_hash","kind":"UNIQUE INDEX","columns":"token_hash"},
    {"table":"password_reset_tokens","index":"ix_password_reset_user_expiry","kind":"NORMAL INDEX","columns":"user_id, expires_at"},
    {"table":"sessions","index":"PRIMARY","kind":"PRIMARY KEY","columns":"session_id"}
  ]', '$[*]' COLUMNS (
    table_name VARCHAR(64) PATH '$.table',
    index_name VARCHAR(64) PATH '$.index',
    index_kind VARCHAR(20) PATH '$.kind',
    indexed_columns VARCHAR(255) PATH '$.columns'
  )
) AS e
LEFT JOIN (
  SELECT s.TABLE_NAME AS table_name, s.INDEX_NAME AS index_name,
         CASE WHEN s.INDEX_NAME = 'PRIMARY' THEN 'PRIMARY KEY'
              WHEN MAX(s.NON_UNIQUE) = 0 THEN 'UNIQUE INDEX'
              ELSE 'NORMAL INDEX' END AS index_kind,
         GROUP_CONCAT(s.COLUMN_NAME ORDER BY s.SEQ_IN_INDEX SEPARATOR ', ') AS indexed_columns
  FROM information_schema.STATISTICS AS s
  WHERE s.TABLE_SCHEMA = 'cx_issue_tracking'
  GROUP BY s.TABLE_NAME, s.INDEX_NAME
) AS a
  ON a.table_name = e.table_name AND a.index_name = e.index_name
ORDER BY e.table_name, e.index_name;

-- 5. Show actual foreign-key column mappings and referenced tables/columns.
SELECT k.TABLE_NAME AS table_name,
       k.CONSTRAINT_NAME AS foreign_key_name,
       GROUP_CONCAT(k.COLUMN_NAME ORDER BY k.ORDINAL_POSITION SEPARATOR ', ') AS source_columns,
       k.REFERENCED_TABLE_NAME AS referenced_table,
       GROUP_CONCAT(k.REFERENCED_COLUMN_NAME ORDER BY k.ORDINAL_POSITION SEPARATOR ', ') AS referenced_columns,
       MAX(r.DELETE_RULE) AS delete_rule,
       MAX(r.UPDATE_RULE) AS update_rule
FROM information_schema.KEY_COLUMN_USAGE AS k
LEFT JOIN information_schema.REFERENTIAL_CONSTRAINTS AS r
  ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA
 AND r.TABLE_NAME = k.TABLE_NAME
 AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
WHERE k.TABLE_SCHEMA = 'cx_issue_tracking'
  AND k.REFERENCED_TABLE_NAME IS NOT NULL
  AND k.TABLE_NAME IN (
    'roles','users','projects','customers','apartments','customer_apartments',
    'issue_categories','issue_subcategories','issues','issue_followups',
    'issue_activity_logs','issue_number_counters','password_reset_tokens','sessions'
  )
GROUP BY k.TABLE_NAME, k.CONSTRAINT_NAME, k.REFERENCED_TABLE_NAME
ORDER BY k.TABLE_NAME, k.CONSTRAINT_NAME;

-- Compare foreign-key names, source columns, and referenced columns/tables with DDL.
SELECT e.table_name, e.constraint_name,
       e.source_columns AS expected_columns, a.source_columns AS actual_columns,
       e.referenced_table AS expected_referenced_table,
       a.referenced_table AS actual_referenced_table,
       e.referenced_columns AS expected_referenced_columns,
       a.referenced_columns AS actual_referenced_columns,
       CASE
         WHEN a.constraint_name IS NULL THEN 'MISSING FOREIGN KEY'
         WHEN LOWER(e.source_columns) <> LOWER(a.source_columns)
           OR e.referenced_table <> a.referenced_table
           OR LOWER(e.referenced_columns) <> LOWER(a.referenced_columns)
           THEN 'FOREIGN KEY MAPPING MISMATCH'
         ELSE 'MATCH'
       END AS audit_status
FROM JSON_TABLE(
  '[
    {"table":"users","name":"fk_users_role","columns":"role_id","ref_table":"roles","ref_columns":"id"},
    {"table":"apartments","name":"fk_apartments_project","columns":"project_id","ref_table":"projects","ref_columns":"id"},
    {"table":"customer_apartments","name":"fk_customer_apartments_customer","columns":"customer_id","ref_table":"customers","ref_columns":"id"},
    {"table":"customer_apartments","name":"fk_customer_apartments_apartment","columns":"apartment_id","ref_table":"apartments","ref_columns":"id"},
    {"table":"issue_subcategories","name":"fk_issue_subcategories_category","columns":"category_id","ref_table":"issue_categories","ref_columns":"id"},
    {"table":"issues","name":"fk_issues_project","columns":"project_id","ref_table":"projects","ref_columns":"id"},
    {"table":"issues","name":"fk_issues_customer","columns":"customer_id","ref_table":"customers","ref_columns":"id"},
    {"table":"issues","name":"fk_issues_apartment","columns":"apartment_id","ref_table":"apartments","ref_columns":"id"},
    {"table":"issues","name":"fk_issues_category","columns":"category_id","ref_table":"issue_categories","ref_columns":"id"},
    {"table":"issues","name":"fk_issues_subcategory","columns":"subcategory_id","ref_table":"issue_subcategories","ref_columns":"id"},
    {"table":"issues","name":"fk_issues_assignee","columns":"assigned_to","ref_table":"users","ref_columns":"id"},
    {"table":"issues","name":"fk_issues_creator","columns":"created_by","ref_table":"users","ref_columns":"id"},
    {"table":"issue_followups","name":"fk_issue_followups_issue","columns":"issue_id","ref_table":"issues","ref_columns":"id"},
    {"table":"issue_followups","name":"fk_issue_followups_user","columns":"created_by","ref_table":"users","ref_columns":"id"},
    {"table":"issue_activity_logs","name":"fk_issue_activity_issue","columns":"issue_id","ref_table":"issues","ref_columns":"id"},
    {"table":"issue_activity_logs","name":"fk_issue_activity_user","columns":"actor_user_id","ref_table":"users","ref_columns":"id"},
    {"table":"password_reset_tokens","name":"fk_password_reset_user","columns":"user_id","ref_table":"users","ref_columns":"id"}
  ]', '$[*]' COLUMNS (
    table_name VARCHAR(64) PATH '$.table',
    constraint_name VARCHAR(64) PATH '$.name',
    source_columns VARCHAR(255) PATH '$.columns',
    referenced_table VARCHAR(64) PATH '$.ref_table',
    referenced_columns VARCHAR(255) PATH '$.ref_columns'
  )
) AS e
LEFT JOIN (
  SELECT k.TABLE_NAME AS table_name, k.CONSTRAINT_NAME AS constraint_name,
         GROUP_CONCAT(k.COLUMN_NAME ORDER BY k.ORDINAL_POSITION SEPARATOR ', ') AS source_columns,
         k.REFERENCED_TABLE_NAME AS referenced_table,
         GROUP_CONCAT(k.REFERENCED_COLUMN_NAME ORDER BY k.ORDINAL_POSITION SEPARATOR ', ') AS referenced_columns
  FROM information_schema.KEY_COLUMN_USAGE AS k
  WHERE k.TABLE_SCHEMA = 'cx_issue_tracking' AND k.REFERENCED_TABLE_NAME IS NOT NULL
  GROUP BY k.TABLE_NAME, k.CONSTRAINT_NAME, k.REFERENCED_TABLE_NAME
) AS a
  ON a.table_name = e.table_name AND a.constraint_name = e.constraint_name
ORDER BY e.table_name, e.constraint_name;

-- 6. Highlight required ENUM definitions. The full column comparison above also
-- marks enum mismatches as TYPE MISMATCH.
SELECT expected.table_name,
       expected.column_name,
       expected.enum_definition AS expected_enum,
       c.COLUMN_TYPE AS actual_enum,
       CASE
         WHEN c.COLUMN_NAME IS NULL THEN 'MISSING COLUMN'
         WHEN LOWER(c.COLUMN_TYPE) = LOWER(expected.enum_definition) THEN 'MATCH'
         ELSE 'ENUM MISMATCH'
       END AS audit_status
FROM (
  SELECT 'users' AS table_name, 'status' AS column_name,
         'enum(''Active'',''Inactive'')' AS enum_definition UNION ALL
  SELECT 'issues', 'priority', 'enum(''Low'',''Medium'',''High'',''Critical'')' UNION ALL
  SELECT 'issues', 'status', 'enum(''Open'',''In Progress'',''Waiting for Customer'',''Resolved'',''Closed'',''Overdue'')' UNION ALL
  SELECT 'issue_followups', 'status', 'enum(''Completed'',''Waiting for Customer'',''Pending'')'
) AS expected
LEFT JOIN information_schema.COLUMNS AS c
  ON c.TABLE_SCHEMA = 'cx_issue_tracking'
 AND c.TABLE_NAME = expected.table_name
 AND c.COLUMN_NAME = expected.column_name
ORDER BY expected.table_name, expected.column_name;

-- 7. Summarize session store columns and collation. Session values are never read.
SELECT c.COLUMN_NAME, c.COLUMN_TYPE, c.IS_NULLABLE, c.COLUMN_KEY, c.COLLATION_NAME, c.EXTRA
FROM information_schema.COLUMNS AS c
WHERE c.TABLE_SCHEMA = 'cx_issue_tracking' AND c.TABLE_NAME = 'sessions'
ORDER BY c.ORDINAL_POSITION;
SELECT TABLE_COLLATION AS session_table_collation, ENGINE AS session_table_engine
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'cx_issue_tracking' AND TABLE_NAME = 'sessions';
-- 8. Summarize the issue-number counter structure. Counter rows are never read.
SELECT c.COLUMN_NAME, c.COLUMN_TYPE, c.IS_NULLABLE, c.COLUMN_KEY, c.EXTRA
FROM information_schema.COLUMNS AS c
WHERE c.TABLE_SCHEMA = 'cx_issue_tracking' AND c.TABLE_NAME = 'issue_number_counters'
ORDER BY c.ORDINAL_POSITION;
-- 9. Summarize reset-token structure. Token hashes and token rows are never read.
SELECT c.COLUMN_NAME, c.COLUMN_TYPE, c.IS_NULLABLE, c.COLUMN_KEY, c.EXTRA
FROM information_schema.COLUMNS AS c
WHERE c.TABLE_SCHEMA = 'cx_issue_tracking' AND c.TABLE_NAME = 'password_reset_tokens'
ORDER BY c.ORDINAL_POSITION;
-- 10. Estimated table row counts for selected operational tables (InnoDB estimates).
-- These are metadata estimates; no issue, customer, session, or token values are read.
SELECT TABLE_NAME AS table_name, TABLE_ROWS AS estimated_rows
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'cx_issue_tracking'
  AND TABLE_NAME IN (
    'customers','projects','issues','issue_followups','issue_number_counters',
    'password_reset_tokens','sessions'
  )
ORDER BY TABLE_NAME;
