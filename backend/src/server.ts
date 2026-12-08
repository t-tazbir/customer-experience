import session from 'express-session';
import MySQLStoreFactory from 'express-mysql-session';
import { loadConfig } from './config/env';
import { createPool } from './db/pool';
import { createApp } from './app';

async function main() {
  const config = loadConfig();
  const pool = createPool(config);
  const MySQLStore = MySQLStoreFactory(session);
  const sessionStore = new MySQLStore({
    host: config.DB_HOST,
    port: config.DB_PORT,
    user: config.DB_USER,
    password: config.DB_PASSWORD,
    database: config.DB_NAME,
    createDatabaseTable: false,
    schema: { tableName: 'sessions' }
  });
  await pool.query('SELECT 1');
  const app = createApp({ config, pool, sessionStore });
  const server = app.listen(config.PORT, () => console.log(`CX Issue API listening on port ${config.PORT}`));
  const shutdown = () => server.close(() => {
    sessionStore.close();
    void pool.end();
  });
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((error: unknown) => {
  console.error('Unable to start CX Issue API', error);
  process.exitCode = 1;
});
