import type { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';

export interface ProjectInput { name: string; code: string; description: string | null; }
export interface ProjectRecord extends ProjectInput {
  id: number; isActive: boolean; issueCount: number; openIssueCount: number;
  customerCount: number; apartmentCount: number;
}
interface ProjectRow extends RowDataPacket {
  id: number; name: string; code: string; description: string | null; is_active: number;
  issue_count: number; open_issue_count: number; customer_count: number; apartment_count: number;
}

const PROJECT_SELECT = `SELECT p.id, p.name, p.code, p.description, p.is_active,
  COUNT(DISTINCT i.id) AS issue_count,
  COUNT(DISTINCT CASE WHEN i.status NOT IN ('Resolved','Closed') THEN i.id END) AS open_issue_count,
  COUNT(DISTINCT ca.customer_id) AS customer_count,
  COUNT(DISTINCT a.id) AS apartment_count
  FROM projects p LEFT JOIN issues i ON i.project_id = p.id
  LEFT JOIN apartments a ON a.project_id = p.id
  LEFT JOIN customer_apartments ca ON ca.apartment_id = a.id`;

function map(row: ProjectRow): ProjectRecord {
  return { id: row.id, name: row.name, code: row.code, description: row.description,
    isActive: Boolean(row.is_active), issueCount: Number(row.issue_count),
    openIssueCount: Number(row.open_issue_count), customerCount: Number(row.customer_count),
    apartmentCount: Number(row.apartment_count) };
}

export class ProjectRepository {
  constructor(private readonly pool: Pool) {}
  async list(search?: string): Promise<ProjectRecord[]> {
    const where = search ? ' WHERE p.name LIKE ? OR p.code LIKE ?' : '';
    const args = search ? [`%${search}%`, `%${search}%`] : [];
    const [rows] = await this.pool.execute<ProjectRow[]>(`${PROJECT_SELECT}${where}
      GROUP BY p.id ORDER BY p.name`, args);
    return rows.map(map);
  }
  async get(id: number): Promise<ProjectRecord | null> {
    const [rows] = await this.pool.execute<ProjectRow[]>(`${PROJECT_SELECT}
      WHERE p.id = ? GROUP BY p.id LIMIT 1`, [id]);
    return rows[0] ? map(rows[0]) : null;
  }
  async create(input: ProjectInput): Promise<ProjectRecord> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      'INSERT INTO projects (name, code, description) VALUES (?, ?, ?)',
      [input.name, input.code, input.description]);
    const created = await this.get(result.insertId);
    if (!created) throw new Error('Created project could not be loaded');
    return created;
  }
  async update(id: number, input: ProjectInput): Promise<ProjectRecord | null> {
    await this.pool.execute<ResultSetHeader>(
      'UPDATE projects SET name = ?, code = ?, description = ? WHERE id = ?',
      [input.name, input.code, input.description, id]);
    return this.get(id);
  }
  async setActive(id: number, active: boolean): Promise<ProjectRecord | null> {
    await this.pool.execute<ResultSetHeader>(
      'UPDATE projects SET is_active = ? WHERE id = ?', [active, id]);
    return this.get(id);
  }
}
