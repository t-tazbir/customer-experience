import { HttpError } from '../../utils/http-error';
import type { ProjectInput, ProjectRepository } from './project.repository';

export class ProjectService {
  constructor(private readonly repository: ProjectRepository) {}
  list(search?: string) { return this.repository.list(search?.trim()); }
  async get(id: number) {
    const project = await this.repository.get(id);
    if (!project) throw new HttpError(404, 'Project not found');
    return project;
  }
  create(input: ProjectInput) { return this.repository.create({ ...input, code: input.code.trim().toUpperCase() }); }
  async update(id: number, input: ProjectInput) {
    const project = await this.repository.update(id, { ...input, code: input.code.trim().toUpperCase() });
    if (!project) throw new HttpError(404, 'Project not found');
    return project;
  }
  async setActive(id: number, isActive: boolean) {
    const project = await this.repository.setActive(id, isActive);
    if (!project) throw new HttpError(404, 'Project not found');
    return project;
  }
}
