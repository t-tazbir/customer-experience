import { HttpError } from '../../utils/http-error';
import type { IssueFilters, IssueInput, IssueRepository } from './issue.repository';

export function dhakaDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export class IssueService {
  constructor(private readonly repository: IssueRepository) {}
  options() { return this.repository.options(); }
  list(filters: IssueFilters, userId: number, assignedOnly = false) {
    return this.repository.list({ ...filters, assignedTo: assignedOnly ? userId : filters.assignedTo });
  }
  async get(id: number) {
    const issue = await this.repository.get(id);
    if (!issue) throw new HttpError(404, 'Issue not found');
    return issue;
  }
  async create(input: IssueInput, actorId: number) {
    if (!input.nextFollowupDate) throw new HttpError(400, 'Next follow-up date is required');
    return this.repository.create(input, actorId, Number(dhakaDate().slice(0, 4)));
  }
  async update(id: number, input: Partial<IssueInput> & { status?: string }, actorId: number) {
    if (input.status && !['Open','In Progress','Waiting for Customer','Resolved','Closed'].includes(input.status)) throw new HttpError(400,'Invalid issue status');
    if (!await this.repository.update(id, input, actorId)) throw new HttpError(404,'Issue not found');
    return this.get(id);
  }
  async addFollowup(id:number, input:{followupDate:string;remarks:string;status:string;nextFollowupDate:string|null}, actorId:number) {
    if (!await this.repository.addFollowup(id,input,actorId)) throw new HttpError(404,'Issue not found');
    return this.get(id);
  }
  followups(from: string, to: string, userId: number, mineOnly: boolean) {
    return this.repository.followups(from,to,mineOnly ? userId : undefined);
  }
  dashboard() {
    const today=dhakaDate();
    return this.repository.dashboard(today,`${today.slice(0,7)}-01`);
  }
  overdue(filters:{page:number;pageSize:number;projectId?:number;priority?:string;assignedTo?:number}) {
    return this.repository.overdue(dhakaDate(),filters);
  }
}
