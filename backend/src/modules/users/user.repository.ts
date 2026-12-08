import type { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { NewUser, UserFilters, UserRepository, UserRole, UserView } from './user.types';
import { HttpError } from '../../utils/http-error';

interface UserRow extends RowDataPacket {
  id: number;
  email: string;
  full_name: string;
  role_id: number;
  role_name: string;
  is_active: number;
  created_at: Date;
  updated_at: Date;
}

const USER_SELECT = `SELECT u.id, u.email, u.name AS full_name, u.role_id, r.name AS role_name,
  (u.status = 'Active') AS is_active, u.created_at, u.updated_at
  FROM users u INNER JOIN roles r ON r.id = u.role_id`;

function toUser(row: UserRow): UserView {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    roleId: row.role_id,
    role: row.role_name,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString()
  };
}

export class MysqlUserRepository implements UserRepository {
  constructor(private readonly pool: Pool) {}

  async list(filters: UserFilters): Promise<{ users: UserView[]; total: number }> {
    const clauses: string[] = [];
    const values: Array<string | number> = [];
    if (filters.search) {
      clauses.push('(u.email LIKE ? OR u.name LIKE ?)');
      values.push(`%${filters.search}%`, `%${filters.search}%`);
    }
    if (filters.roleId !== undefined) { clauses.push('u.role_id = ?'); values.push(filters.roleId); }
    if (filters.status) { clauses.push('u.status = ?'); values.push(filters.status === 'active' ? 'Active' : 'Inactive'); }
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
    const [countRows] = await this.pool.execute<(RowDataPacket & { total: number })[]>(
      `SELECT COUNT(*) AS total FROM users u${where}`, values
    );
    const [rows] = await this.pool.execute<UserRow[]>(
      `${USER_SELECT}${where} ORDER BY u.name ASC LIMIT ? OFFSET ?`,
      [...values, filters.pageSize, (filters.page - 1) * filters.pageSize]
    );
    return { users: rows.map(toUser), total: Number(countRows[0]?.total ?? 0) };
  }

  async findById(id: number): Promise<UserView | null> {
    const [rows] = await this.pool.execute<UserRow[]>(`${USER_SELECT} WHERE u.id = ? LIMIT 1`, [id]);
    return rows[0] ? toUser(rows[0]) : null;
  }

  async listRoles(): Promise<UserRole[]> {
    const [rows] = await this.pool.execute<(RowDataPacket & UserRole)[]>(
      'SELECT id, name, description FROM roles ORDER BY id ASC'
    );
    return rows.map((row) => ({ id: row.id, name: row.name, description: row.description }));
  }

  async roleExists(roleId: number): Promise<boolean> {
    const [rows] = await this.pool.execute<RowDataPacket[]>('SELECT id FROM roles WHERE id = ? LIMIT 1', [roleId]);
    return rows.length > 0;
  }

  async emailExists(email: string, exceptId?: number): Promise<boolean> {
    const sql = exceptId === undefined
      ? 'SELECT id FROM users WHERE email = ? LIMIT 1'
      : 'SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1';
    const [rows] = await this.pool.execute<RowDataPacket[]>(sql, exceptId === undefined ? [email] : [email, exceptId]);
    return rows.length > 0;
  }

  async create(input: NewUser): Promise<UserView> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      "INSERT INTO users (email, name, password, role_id, status) VALUES (?, ?, ?, ?, 'Active')",
      [input.email, input.fullName, input.passwordHash, input.roleId]
    );
    const created = await this.findById(result.insertId);
    if (!created) throw new Error('Created user could not be loaded');
    return created;
  }

  async update(id: number, input: { email: string; fullName: string; roleId: number }): Promise<UserView | null> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute<RowDataPacket[]>("SELECT id FROM roles WHERE name = 'Admin' FOR UPDATE");
      const [rows] = await connection.execute<UserRow[]>(`${USER_SELECT} WHERE u.id = ? FOR UPDATE`, [id]);
      const current = rows[0];
      if (!current) { await connection.rollback(); return null; }
      await this.assertAdminWillRemain(connection, current, input.roleId);
      await connection.execute('UPDATE users SET email = ?, name = ?, role_id = ? WHERE id = ?', [input.email, input.fullName, input.roleId, id]);
      await this.revokeSessions(connection, id);
      await connection.commit();
      return this.findById(id);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally { connection.release(); }
  }

  async setActive(id: number, isActive: boolean): Promise<UserView | null> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute<RowDataPacket[]>("SELECT id FROM roles WHERE name = 'Admin' FOR UPDATE");
      const [rows] = await connection.execute<UserRow[]>(`${USER_SELECT} WHERE u.id = ? FOR UPDATE`, [id]);
      const current = rows[0];
      if (!current) { await connection.rollback(); return null; }
      if (!isActive && Boolean(current.is_active)) await this.assertAdminWillRemain(connection, current, current.role_id, false);
      await connection.execute('UPDATE users SET status = ? WHERE id = ?', [isActive ? 'Active' : 'Inactive', id]);
      await this.revokeSessions(connection, id);
      await connection.commit();
      return this.findById(id);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally { connection.release(); }
  }

  async resetPassword(id: number, passwordHash: string): Promise<boolean> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [result] = await connection.execute<ResultSetHeader>(
        'UPDATE users SET password = ? WHERE id = ?', [passwordHash, id]
      );
      if (result.affectedRows === 0) { await connection.rollback(); return false; }
      await this.revokeSessions(connection, id);
      await connection.commit();
      return true;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally { connection.release(); }
  }

  private async revokeSessions(connection: Awaited<ReturnType<Pool['getConnection']>>, userId: number): Promise<void> {
    await connection.execute(
      "DELETE FROM sessions WHERE JSON_UNQUOTE(JSON_EXTRACT(data, '$.user.id')) = ?",
      [String(userId)]
    );
  }

  private async assertAdminWillRemain(
    connection: Awaited<ReturnType<Pool['getConnection']>>,
    current: UserRow,
    newRoleId: number,
    willRemainActive = true
  ): Promise<void> {
    if (current.role_name !== 'Admin' || !Boolean(current.is_active)) return;
    const [roleRows] = await connection.execute<RowDataPacket[]>('SELECT name FROM roles WHERE id = ?', [newRoleId]);
    if (roleRows[0]?.name === 'Admin' && willRemainActive) return;
    const [admins] = await connection.execute<RowDataPacket[]>(
      `SELECT u.id FROM users u INNER JOIN roles r ON r.id = u.role_id
       WHERE r.name = 'Admin' AND u.status = 'Active' FOR UPDATE`
    );
    if (admins.length <= 1) throw new HttpError(409, 'The last active Admin cannot be deactivated or demoted');
  }
}
