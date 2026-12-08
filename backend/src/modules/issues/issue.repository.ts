import type { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { HttpError } from '../../utils/http-error';

export interface IssueInput {
  projectId: number; customerId: number | null; apartmentId: number | null; categoryId: number;
  subcategoryId: number | null; title: string; description: string; priority: 'Low'|'Medium'|'High'|'Critical';
  assignedTo: number | null; issueDate: string; nextFollowupDate: string;
}
export interface IssueFilters { search?: string; projectId?: number; categoryId?: number; priority?: string; status?: string; assignedTo?: number; page: number; pageSize: number; sort: 'created'|'followup'; direction: 'asc'|'desc'; }
export interface IssueView {
  id:number; issueNumber:string; title:string; description:string; projectId:number; projectName:string;
  customerId:number|null; customerName:string|null; apartmentId:number|null; apartmentName:string|null;
  categoryId:number; categoryName:string; subcategoryId:number|null; subcategoryName:string|null;
  priority:string; status:string; assignedTo:number|null; assigneeName:string|null;
  issueDate:string; nextFollowupDate:string|null; createdAt:Date|string; updatedAt:Date|string;
  followups?:RowDataPacket[]; activity?:RowDataPacket[];
}
const ISSUE_SELECT = `SELECT i.id, i.issue_number AS issueNumber, i.title, i.description, i.project_id AS projectId,
  p.name AS projectName, i.customer_id AS customerId, c.full_name AS customerName,
  i.apartment_id AS apartmentId, a.unit_number AS apartmentName, i.category_id AS categoryId,
  cat.name AS categoryName, i.subcategory_id AS subcategoryId, sub.name AS subcategoryName,
  i.priority, i.status, i.assigned_to AS assignedTo, u.name AS assigneeName,
  i.issue_date AS issueDate, i.next_followup_date AS nextFollowupDate, i.created_at AS createdAt,
  i.updated_at AS updatedAt
  FROM issues i JOIN projects p ON p.id = i.project_id
  LEFT JOIN customers c ON c.id = i.customer_id LEFT JOIN apartments a ON a.id = i.apartment_id
  JOIN issue_categories cat ON cat.id = i.category_id LEFT JOIN issue_subcategories sub ON sub.id = i.subcategory_id
  LEFT JOIN users u ON u.id = i.assigned_to`;
interface IssueDbRow extends RowDataPacket { id: number; issueNumber: string; }
function dateOnly(value:unknown):string|null{
  if(value===null||value===undefined)return null;
  return value instanceof Date?value.toISOString().slice(0,10):String(value).slice(0,10);
}

export class IssueRepository {
  constructor(private readonly pool: Pool) {}
  async options() {
    const [projects]=await this.pool.execute<RowDataPacket[]>('SELECT id,name,code FROM projects WHERE is_active=1 ORDER BY name');
    const [customers]=await this.pool.execute<RowDataPacket[]>('SELECT id,full_name AS name,phone FROM customers WHERE is_active=1 ORDER BY full_name LIMIT 500');
    const [apartments]=await this.pool.execute<RowDataPacket[]>('SELECT a.id,a.project_id AS projectId,a.unit_number AS unitNumber,p.name AS projectName FROM apartments a JOIN projects p ON p.id=a.project_id WHERE a.is_active=1 AND p.is_active=1 ORDER BY p.name,a.unit_number');
    const [categories]=await this.pool.execute<RowDataPacket[]>('SELECT id,name FROM issue_categories WHERE is_active=1 ORDER BY name');
    const [subcategories]=await this.pool.execute<RowDataPacket[]>('SELECT id,category_id AS categoryId,name FROM issue_subcategories WHERE is_active=1 ORDER BY name');
    const [employees]=await this.pool.execute<RowDataPacket[]>(`SELECT u.id,u.name FROM users u JOIN roles r ON r.id=u.role_id WHERE u.status='Active' AND r.name IN ('CX Employee','CX Manager') ORDER BY u.name`);
    return {projects,customers,apartments,categories,subcategories,employees};
  }
  async list(filters: IssueFilters) {
    const clauses: string[] = []; const values: Array<string|number> = [];
    if (filters.search) { clauses.push('(i.issue_number LIKE ? OR i.title LIKE ? OR c.full_name LIKE ?)'); values.push(...Array(3).fill(`%${filters.search}%`)); }
    for (const [column, value] of [['i.project_id', filters.projectId], ['i.category_id', filters.categoryId], ['i.priority', filters.priority], ['i.status', filters.status], ['i.assigned_to', filters.assignedTo]] as const) {
      if (value !== undefined) { clauses.push(`${column} = ?`); values.push(value); }
    }
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
    const [counts] = await this.pool.execute<(RowDataPacket & { total: number })[]>(`SELECT COUNT(*) total FROM issues i LEFT JOIN customers c ON c.id=i.customer_id${where}`, values);
    const sortColumn = filters.sort === 'followup' ? 'i.next_followup_date' : 'i.created_at';
    const [rows] = await this.pool.execute<RowDataPacket[]>(`${ISSUE_SELECT}${where} ORDER BY ${sortColumn} ${filters.direction.toUpperCase()}, i.id DESC LIMIT ? OFFSET ?`, [...values, filters.pageSize, (filters.page - 1) * filters.pageSize]);
    return { data: rows.map((row) => this.safeIssue(row)), pagination: { page: filters.page, pageSize: filters.pageSize, total: Number(counts[0]?.total ?? 0) } };
  }
  async get(id: number) {
    const [rows] = await this.pool.execute<IssueDbRow[]>(`${ISSUE_SELECT} WHERE i.id = ? LIMIT 1`, [id]);
    if (!rows[0]) return null;
    const [followups] = await this.pool.execute<RowDataPacket[]>(`SELECT f.id, f.followup_at AS followupDate, f.notes AS remarks,
      f.status, f.next_followup_date AS nextFollowupDate, u.id AS followupById, u.name AS followupBy, f.created_at AS createdAt
      FROM issue_followups f JOIN users u ON u.id=f.created_by WHERE f.issue_id=? ORDER BY f.created_at DESC, f.id DESC`, [id]);
    const [activity] = await this.pool.execute<RowDataPacket[]>(`SELECT l.id, l.action, l.old_value AS oldValue, l.new_value AS newValue,
      l.created_at AS createdAt, u.name AS actorName FROM issue_activity_logs l JOIN users u ON u.id=l.actor_user_id
      WHERE l.issue_id=? ORDER BY l.created_at DESC, l.id DESC`, [id]);
    return { ...this.safeIssue(rows[0]), followups, activity };
  }
  async create(input: IssueInput, actorId: number, year: number): Promise<{ id: number; issueNumber: string }> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      await this.validateRelated(connection, input);
      await connection.execute('INSERT INTO issue_number_counters (issue_year,last_number) VALUES (?,LAST_INSERT_ID(1)) ON DUPLICATE KEY UPDATE last_number=LAST_INSERT_ID(last_number+1)', [year]);
      const [counterRows] = await connection.query<RowDataPacket[]>('SELECT LAST_INSERT_ID() AS nextNumber');
      const counter = counterRows[0];
      if (!counter) throw new Error('Unable to allocate an issue number');
      if (Number(counter.nextNumber) > 99999) throw new HttpError(409,'The yearly issue number sequence is exhausted');
      const issueNumber = `CX-${year}-${String(counter.nextNumber).padStart(5, '0')}`;
      const [result] = await connection.execute<ResultSetHeader>(`INSERT INTO issues
        (issue_number,title,description,project_id,customer_id,apartment_id,category_id,subcategory_id,priority,status,assigned_to,created_by,issue_date,next_followup_date)
        VALUES (?,?,?,?,?,?,?,?,?,'Open',?,?,?,?)`,
        [issueNumber,input.title,input.description,input.projectId,input.customerId,input.apartmentId,input.categoryId,input.subcategoryId,input.priority,input.assignedTo,actorId,input.issueDate,input.nextFollowupDate]);
      await connection.execute('INSERT INTO issue_activity_logs (issue_id,actor_user_id,action,new_value) VALUES (?,?,?,?)',
        [result.insertId,actorId,'Issue created',JSON.stringify({ issueNumber, ...input, status: 'Open' })]);
      await connection.commit(); return { id: result.insertId, issueNumber };
    } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); }
  }
  async update(id: number, input: Partial<IssueInput> & { status?: string }, actorId: number) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [lockedRows]=await connection.execute<RowDataPacket[]>('SELECT * FROM issues WHERE id=? FOR UPDATE',[id]);
      const locked=lockedRows[0];
      if(!locked){await connection.rollback();return false}
      const nextDate=input.nextFollowupDate!==undefined?input.nextFollowupDate:dateOnly(locked.next_followup_date);
      const nextStatus=input.status??String(locked.status);
      if (!['Resolved','Closed'].includes(nextStatus) && !nextDate) throw new HttpError(400, 'Active issues require a next follow-up date');
      if (['projectId','customerId','apartmentId','categoryId','subcategoryId','assignedTo'].some((key)=>key in input)) {
        await this.validateRelated(connection, {
          projectId:input.projectId ?? Number(locked.project_id), customerId:input.customerId === undefined ? locked.customer_id as number|null : input.customerId,
          apartmentId:input.apartmentId === undefined ? locked.apartment_id as number|null : input.apartmentId, categoryId:input.categoryId ?? Number(locked.category_id),
          subcategoryId:input.subcategoryId === undefined ? locked.subcategory_id as number|null : input.subcategoryId,
          title:input.title ?? String(locked.title), description:input.description ?? String(locked.description),
          priority:(input.priority ?? String(locked.priority)) as IssueInput['priority'], assignedTo:input.assignedTo === undefined ? locked.assigned_to as number|null : input.assignedTo,
          issueDate:input.issueDate ?? dateOnly(locked.issue_date) ?? '', nextFollowupDate:nextDate ?? ''
        });
      }
      const editable = ['title','description','project_id','customer_id','apartment_id','category_id','subcategory_id','priority','assigned_to','issue_date','next_followup_date','status'] as const;
      const mapping: Record<typeof editable[number], keyof IssueInput | 'status'> = { title:'title',description:'description',project_id:'projectId',customer_id:'customerId',apartment_id:'apartmentId',category_id:'categoryId',subcategory_id:'subcategoryId',priority:'priority',assigned_to:'assignedTo',issue_date:'issueDate',next_followup_date:'nextFollowupDate',status:'status' };
      const setters: string[]=[]; const values: Array<string|number|null>=[]; const changed: Record<string,unknown>={};
      for (const col of editable) { const key=mapping[col]; if (input[key] !== undefined) { setters.push(`${col}=?`); values.push(input[key]); changed[key]=input[key]; } }
      if (['Resolved','Closed'].includes(nextStatus) && input.nextFollowupDate === undefined) setters.push('next_followup_date=NULL');
      if (input.status === 'Resolved') setters.push('resolved_at=COALESCE(resolved_at,CURRENT_TIMESTAMP)');
      if (input.status === 'Closed') setters.push('closed_at=COALESCE(closed_at,CURRENT_TIMESTAMP)');
      if (input.status && !['Resolved','Closed'].includes(input.status)) { setters.push('resolved_at=NULL','closed_at=NULL'); }
      if (setters.length) {
        values.push(id); await connection.execute(`UPDATE issues SET ${setters.join(',')} WHERE id=?`, values);
        await connection.execute('INSERT INTO issue_activity_logs (issue_id,actor_user_id,action,old_value,new_value) VALUES (?,?,?,?,?)',
          [id,actorId,'Issue updated',JSON.stringify(locked),JSON.stringify(changed)]);
      }
      await connection.commit(); return true;
    } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); }
  }
  async addFollowup(id: number, input: { followupDate: string; remarks: string; status: string; nextFollowupDate: string | null }, actorId: number) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [issueRows] = await connection.execute<RowDataPacket[]>('SELECT id,status,next_followup_date FROM issues WHERE id=? FOR UPDATE',[id]);
      if (!issueRows[0]) { await connection.rollback(); return false; }
      if (!['Resolved','Closed'].includes(issueRows[0].status) && !input.nextFollowupDate) throw new HttpError(400,'Active follow-ups require a next follow-up date');
      const [result] = await connection.execute<ResultSetHeader>(`INSERT INTO issue_followups
        (issue_id,created_by,followup_at,notes,status,next_followup_date) VALUES (?,?,CONCAT(?, ' 00:00:00'),?,?,?)`,
        [id,actorId,input.followupDate,input.remarks,input.status,input.nextFollowupDate]);
      await connection.execute('UPDATE issues SET next_followup_date=? WHERE id=?',[input.nextFollowupDate,id]);
      const value={ followupId:result.insertId,...input,followupBy:actorId };
      await connection.execute('INSERT INTO issue_activity_logs (issue_id,actor_user_id,action,new_value) VALUES (?,?,?,?)',[id,actorId,'Follow-up recorded',JSON.stringify(value)]);
      await connection.commit(); return true;
    } catch(error){ await connection.rollback(); throw error; } finally { connection.release(); }
  }
  async followups(from: string, to: string, assignedTo?: number) {
    const assigned = assignedTo === undefined ? '' : ' AND i.assigned_to=?';
    const params = assignedTo === undefined ? [from,to] : [from,to,assignedTo];
    const [rows] = await this.pool.execute<RowDataPacket[]>(`${ISSUE_SELECT}
      WHERE i.next_followup_date BETWEEN ? AND ?${assigned} AND i.status NOT IN ('Resolved','Closed')
      ORDER BY i.next_followup_date,i.priority DESC`,params);
    return rows.map((row)=>this.safeIssue(row));
  }
  async dashboard(today: string, monthStart: string) {
    const [[counts]] = await this.pool.execute<RowDataPacket[]>(`SELECT COUNT(*) total,
      SUM(status='Open') openCount,SUM(status='In Progress') progressCount,SUM(status='Waiting for Customer') waitingCount,
      SUM(status='Resolved') resolvedCount,SUM(status NOT IN ('Resolved','Closed') AND next_followup_date < ?) overdueCount,
      SUM(next_followup_date=?) todayCount,SUM(next_followup_date>? AND next_followup_date<=DATE_ADD(?,INTERVAL 7 DAY)) upcomingCount
      FROM issues`,[today,today,today,today]);
    const [projectDistribution] = await this.pool.execute<RowDataPacket[]>(`SELECT p.name label,COUNT(i.id) count FROM projects p LEFT JOIN issues i ON i.project_id=p.id GROUP BY p.id ORDER BY count DESC`);
    const [categoryDistribution] = await this.pool.execute<RowDataPacket[]>(`SELECT c.name label,COUNT(i.id) count FROM issue_categories c LEFT JOIN issues i ON i.category_id=c.id GROUP BY c.id ORDER BY count DESC`);
    const [monthly] = await this.pool.execute<RowDataPacket[]>(`WITH RECURSIVE months(month_start) AS (
      SELECT DATE_SUB(CAST(? AS DATE), INTERVAL 11 MONTH)
      UNION ALL SELECT DATE_ADD(month_start, INTERVAL 1 MONTH) FROM months WHERE month_start < CAST(? AS DATE)
      ) SELECT DATE_FORMAT(m.month_start,'%Y-%m') month,
      (SELECT COUNT(*) FROM issues i WHERE i.created_at >= m.month_start AND i.created_at < DATE_ADD(m.month_start,INTERVAL 1 MONTH)) created,
      (SELECT COUNT(*) FROM issues i WHERE i.resolved_at >= m.month_start AND i.resolved_at < DATE_ADD(m.month_start,INTERVAL 1 MONTH)) resolved
      FROM months m ORDER BY m.month_start`,[monthStart,monthStart]);
    const [recent] = await this.pool.execute<RowDataPacket[]>(`${ISSUE_SELECT} ORDER BY i.created_at DESC LIMIT 8`);
    const [overdue] = await this.pool.execute<RowDataPacket[]>(`${ISSUE_SELECT} WHERE i.next_followup_date<? AND i.status NOT IN ('Resolved','Closed') ORDER BY i.next_followup_date LIMIT 8`,[today]);
    const [todayRows] = await this.pool.execute<RowDataPacket[]>(`${ISSUE_SELECT} WHERE i.next_followup_date=? AND i.status NOT IN ('Resolved','Closed') ORDER BY i.next_followup_date LIMIT 8`,[today]);
    const [upcoming] = await this.pool.execute<RowDataPacket[]>(`${ISSUE_SELECT} WHERE i.next_followup_date>? AND i.next_followup_date<=DATE_ADD(?,INTERVAL 7 DAY) AND i.status NOT IN ('Resolved','Closed') ORDER BY i.next_followup_date LIMIT 8`,[today,today]);
    return { counts, projectDistribution, categoryDistribution, monthly, recent:recent.map((r)=>this.safeIssue(r)), overdue:overdue.map((r)=>this.safeIssue(r)), today:todayRows.map((r)=>this.safeIssue(r)), upcoming:upcoming.map((r)=>this.safeIssue(r)) };
  }
  async overdue(today: string, filters: { page:number; pageSize:number; projectId?:number; priority?:string; assignedTo?:number }) {
    const clauses=[`i.next_followup_date < ?`,`i.status NOT IN ('Resolved','Closed')`]; const values: Array<string|number>=[today];
    if(filters.projectId){clauses.push('i.project_id=?');values.push(filters.projectId)} if(filters.priority){clauses.push('i.priority=?');values.push(filters.priority)} if(filters.assignedTo){clauses.push('i.assigned_to=?');values.push(filters.assignedTo)}
    const where=` WHERE ${clauses.join(' AND ')}`;
    const [count]=await this.pool.execute<(RowDataPacket&{total:number})[]>(`SELECT COUNT(*) total FROM issues i${where}`,values);
    const overdueSelect = ISSUE_SELECT.replace(' FROM issues', `,
      (SELECT MAX(f.followup_at) FROM issue_followups f WHERE f.issue_id=i.id) AS lastFollowupDate,
      DATEDIFF(?,i.next_followup_date) AS overdueDays FROM issues`);
    const [rows]=await this.pool.execute<RowDataPacket[]>(`${overdueSelect}${where} ORDER BY i.next_followup_date LIMIT ? OFFSET ?`,[today,...values,filters.pageSize,(filters.page-1)*filters.pageSize]);
    return {data:rows.map((r)=>({...this.safeIssue(r),lastFollowupDate:r.lastFollowupDate,overdueDays:Number(r.overdueDays)})),pagination:{page:filters.page,pageSize:filters.pageSize,total:Number(count[0]?.total??0)}};
  }
  private async validateRelated(connection: Awaited<ReturnType<Pool['getConnection']>>, input: IssueInput) {
    const [projects]=await connection.execute<RowDataPacket[]>('SELECT id FROM projects WHERE id=? AND is_active=1',[input.projectId]); if(!projects.length) throw new HttpError(400,'Project is unavailable');
    const [categories]=await connection.execute<RowDataPacket[]>('SELECT id FROM issue_categories WHERE id=? AND is_active=1',[input.categoryId]); if(!categories.length) throw new HttpError(400,'Category is unavailable');
    if(input.subcategoryId){const [subs]=await connection.execute<RowDataPacket[]>('SELECT id FROM issue_subcategories WHERE id=? AND category_id=? AND is_active=1',[input.subcategoryId,input.categoryId]);if(!subs.length)throw new HttpError(400,'Subcategory does not belong to the selected category');}
    if(input.apartmentId){const [apartments]=await connection.execute<RowDataPacket[]>('SELECT id FROM apartments WHERE id=? AND project_id=? AND is_active=1',[input.apartmentId,input.projectId]);if(!apartments.length)throw new HttpError(400,'Apartment is unavailable for the selected project');}
    if(input.customerId){const [customers]=await connection.execute<RowDataPacket[]>('SELECT id FROM customers WHERE id=? AND is_active=1',[input.customerId]);if(!customers.length)throw new HttpError(400,'Customer is unavailable');if(input.apartmentId){const [linked]=await connection.execute<RowDataPacket[]>('SELECT customer_id FROM customer_apartments WHERE customer_id=? AND apartment_id=?',[input.customerId,input.apartmentId]);if(!linked.length)throw new HttpError(400,'Customer is not associated with the selected apartment');}}
    if(input.assignedTo){const [employees]=await connection.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=? AND u.status='Active' AND r.name IN ('CX Employee','CX Manager')`,[input.assignedTo]);if(!employees.length)throw new HttpError(400,'Responsible employee is unavailable');}
  }
  private safeIssue(row: RowDataPacket): IssueView {
    return {
      id:Number(row.id), issueNumber:String(row.issueNumber), title:String(row.title), description:String(row.description),
      projectId:Number(row.projectId), projectName:String(row.projectName), customerId:row.customerId === null ? null : Number(row.customerId),
      customerName:row.customerName === null ? null : String(row.customerName), apartmentId:row.apartmentId === null ? null : Number(row.apartmentId),
      apartmentName:row.apartmentName === null ? null : String(row.apartmentName), categoryId:Number(row.categoryId), categoryName:String(row.categoryName),
      subcategoryId:row.subcategoryId === null ? null : Number(row.subcategoryId), subcategoryName:row.subcategoryName === null ? null : String(row.subcategoryName),
      priority:String(row.priority), status:String(row.status), assignedTo:row.assignedTo === null ? null : Number(row.assignedTo),
      assigneeName:row.assigneeName === null ? null : String(row.assigneeName), issueDate:dateOnly(row.issueDate) ?? '',
      nextFollowupDate:dateOnly(row.nextFollowupDate),
      createdAt:String(row.createdAt), updatedAt:String(row.updatedAt)
    };
  }
}
