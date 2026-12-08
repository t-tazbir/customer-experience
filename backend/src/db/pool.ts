import mysql from 'mysql2/promise';
import type { AppConfig } from '../config/env';

export function createPool(config: AppConfig): mysql.Pool {
  return mysql.createPool({
    host: config.DB_HOST,
    port: config.DB_PORT,
    database: config.DB_NAME,
    user: config.DB_USER,
    password: config.DB_PASSWORD,
    waitForConnections: true,
    connectionLimit: config.DB_CONNECTION_LIMIT,
    queueLimit: 0,
    enableKeepAlive: true,
    charset: 'utf8mb4',
    timezone: 'Z'
  });
}
