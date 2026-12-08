import type { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { HttpError } from '../../utils/http-error';

export interface CustomerInput { name: string; mobile: string; email: string | null; address: string | null; apartmentIds: number[]; }
export interface CustomerRowView { id: number; name: string; mobile: string | null; email: string | null; address: string | null; }
interface CustomerDbRow extends RowDataPacket { id: number; name: string; mobile: string | null; email: string | null; address: string | null; }
const CUSTOMER_SELECT = 'SELECT id, full_name AS name, phone AS mobile, email, address FROM customers';

export class CustomerRepository {
  constructor(private readonly pool: Pool) {}
  async mobileExists(mobile: string, exceptId?: number): Promise<boolean> {
    const phoneExpression = "REPLACE(REPLACE(REPLACE(REPLACE(phone,' ',''),'-',''),'(',''),')','')";
    const sql = exceptId === undefined
      ? `SELECT id FROM customers WHERE ${phoneExpression} = ? LIMIT 1`
      : `SELECT id FROM customers WHERE ${phoneExpression} = ? AND id <> ? LIMIT 1`;
    const [rows] = await this.pool.execute<RowDataPacket[]>(sql, exceptId === undefined ? [mobile] : [mobile, exceptId]);
    return rows.length > 0;
  }
  async list(search?: string): Promise<CustomerRowView[]> {
    const [rows] = await this.pool.execute<CustomerDbRow[]>(`${CUSTOMER_SELECT}${search ? ' WHERE full_name LIKE ? OR phone LIKE ? OR email LIKE ?' : ''} ORDER BY full_name LIMIT 500`,
      search ? [`%${search}%`, `%${search}%`, `%${search}%`] : []);
    return rows;
  }
  async get(id: number): Promise<(CustomerRowView & { apartments: unknown[]; projects: unknown[]; issues: unknown[] }) | null> {
    const [rows] = await this.pool.execute<CustomerDbRow[]>(`${CUSTOMER_SELECT} WHERE id = ? LIMIT 1`, [id]);
    if (!rows[0]) return null;
    const [apartments] = await this.pool.execute<RowDataPacket[]>(`SELECT a.id, a.unit_number AS unitNumber,
      a.building_name AS buildingName, p.id AS projectId, p.name AS projectName
      FROM customer_apartments ca JOIN apartments a ON a.id = ca.apartment_id
      JOIN projects p ON p.id = a.project_id WHERE ca.customer_id = ? ORDER BY p.name, a.unit_number`, [id]);
    const [issues] = await this.pool.execute<RowDataPacket[]>(`SELECT id, issue_number AS issueNumber, title, status, priority
      FROM issues WHERE customer_id = ? ORDER BY created_at DESC LIMIT 100`, [id]);
    const projects = [...new Map(apartments.map((row) => [row.projectId, { id: row.projectId, name: row.projectName }])).values()];
    return { ...rows[0], apartments, projects, issues };
  }
  async create(input: CustomerInput): Promise<CustomerRowView> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      if (input.apartmentIds.length) await this.validateApartments(connection, input.apartmentIds);
      const [result] = await connection.execute<ResultSetHeader>(
        'INSERT INTO customers (full_name, phone, email, address) VALUES (?, ?, ?, ?)',
        [input.name, input.mobile, input.email, input.address]);
      for (const apartmentId of input.apartmentIds) await connection.execute(
        'INSERT INTO customer_apartments (customer_id, apartment_id) VALUES (?, ?)', [result.insertId, apartmentId]);
      await connection.commit();
      return { id: result.insertId, name: input.name, mobile: input.mobile, email: input.email, address: input.address };
    } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); }
  }
  async update(id: number, input: CustomerInput): Promise<CustomerRowView | null> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      if (input.apartmentIds.length) await this.validateApartments(connection, input.apartmentIds);
      const [result] = await connection.execute<ResultSetHeader>(
        'UPDATE customers SET full_name = ?, phone = ?, email = ?, address = ? WHERE id = ?',
        [input.name, input.mobile, input.email, input.address, id]);
      if (!result.affectedRows) {
        const [existing] = await connection.execute<RowDataPacket[]>('SELECT id FROM customers WHERE id=?',[id]);
        if (!existing.length) { await connection.rollback(); return null; }
      }
      for (const apartmentId of input.apartmentIds) await connection.execute(
        'INSERT IGNORE INTO customer_apartments (customer_id, apartment_id) VALUES (?, ?)', [id, apartmentId]);
      await connection.commit();
      return { id, name: input.name, mobile: input.mobile, email: input.email, address: input.address };
    } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); }
  }
  private async validateApartments(connection: Awaited<ReturnType<Pool['getConnection']>>, ids: number[]) {
    const placeholders = ids.map(() => '?').join(',');
    const [rows] = await connection.execute<RowDataPacket[]>(`SELECT id FROM apartments WHERE id IN (${placeholders}) AND is_active=1`, ids);
    if (rows.length !== ids.length) throw new HttpError(400,'One or more apartments are unavailable');
  }
}
