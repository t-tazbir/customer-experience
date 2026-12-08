import type { Pool } from 'mysql2/promise';

export const MYSQL_SESSION_TABLE = 'sessions';

export async function verifySessionTable(pool: Pool, databaseName: string): Promise<void> {
  try {
    await pool.query(
      `SELECT \`session_id\`, \`expires\`, \`data\` FROM \`${MYSQL_SESSION_TABLE}\` LIMIT 0`
    );
  } catch {
    throw new Error(
      `Required persistent session table "${databaseName}.${MYSQL_SESSION_TABLE}" is missing or incompatible. ` +
      'Provision it with database/provision-sessions.sql before starting the API.'
    );
  }
}
