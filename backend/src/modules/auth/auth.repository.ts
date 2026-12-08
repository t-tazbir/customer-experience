import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { AuthRepository, UserCredential, RoleName } from './auth.types';

interface UserRow extends RowDataPacket {
  id: number;
  email: string;
  full_name: string;
  password_hash: string;
  is_active: number;
  role_name: RoleName;
}

export class MysqlAuthRepository implements AuthRepository {
  constructor(private readonly pool: Pool) {}

  async findByEmail(email: string): Promise<UserCredential | null> {
    const [rows] = await this.pool.execute<UserRow[]>(
      `SELECT u.id, u.email, u.name AS full_name, u.password AS password_hash,
              (u.status = 'Active') AS is_active, r.name AS role_name
       FROM users u INNER JOIN roles r ON r.id = u.role_id
       WHERE u.email = ? LIMIT 1`,
      [email]
    );
    return rows[0] ? this.toCredential(rows[0]) : null;
  }

  async findById(id: number): Promise<UserCredential | null> {
    const [rows] = await this.pool.execute<UserRow[]>(
      `SELECT u.id, u.email, u.name AS full_name, u.password AS password_hash,
              (u.status = 'Active') AS is_active, r.name AS role_name
       FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE u.id = ? LIMIT 1`, [id]
    );
    return rows[0] ? this.toCredential(rows[0]) : null;
  }

  private toCredential(row: UserRow): UserCredential {
    return {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      passwordHash: row.password_hash,
      isActive: Boolean(row.is_active),
      role: row.role_name
    };
  }
}
