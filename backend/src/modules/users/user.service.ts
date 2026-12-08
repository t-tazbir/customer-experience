import { HttpError } from '../../utils/http-error';
import type { UserFilters, UserRepository, UserView, PasswordHasher } from './user.types';

function normalizeEmail(email: string): string { return email.trim().toLowerCase(); }

function rethrowDuplicate(error: unknown): never {
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY') {
    throw new HttpError(409, 'A user with this email already exists');
  }
  throw error;
}

export class UserService {
  constructor(private readonly users: UserRepository, private readonly passwords: PasswordHasher) {}

  list(filters: UserFilters) { return this.users.list(filters); }

  async get(id: number): Promise<UserView> {
    const user = await this.users.findById(id);
    if (!user) throw new HttpError(404, 'User not found');
    return user;
  }

  listRoles() { return this.users.listRoles(); }

  async create(input: { email: string; fullName: string; roleId: number; password: string }): Promise<UserView> {
    const email = normalizeEmail(input.email);
    await this.assertRole(input.roleId);
    if (await this.users.emailExists(email)) throw new HttpError(409, 'A user with this email already exists');
    const passwordHash = await this.passwords.hash(input.password);
    try { return await this.users.create({ email, fullName: input.fullName.trim(), roleId: input.roleId, passwordHash }); }
    catch (error) { return rethrowDuplicate(error); }
  }

  async update(
    id: number,
    actorId: number,
    input: { email: string; fullName: string; roleId: number }
  ): Promise<UserView> {
    const email = normalizeEmail(input.email);
    await this.assertRole(input.roleId);
    if (await this.users.emailExists(email, id)) throw new HttpError(409, 'A user with this email already exists');
    const current = await this.users.findById(id);
    if (!current) throw new HttpError(404, 'User not found');
    if (actorId === id && input.roleId !== current.roleId) throw new HttpError(403, 'You cannot change your own role');
    try {
      const updated = await this.users.update(id, { email, fullName: input.fullName.trim(), roleId: input.roleId });
      if (!updated) throw new HttpError(404, 'User not found');
      return updated;
    } catch (error) { return rethrowDuplicate(error); }
  }

  async setStatus(id: number, isActive: boolean): Promise<UserView> {
    const user = await this.users.setActive(id, isActive);
    if (!user) throw new HttpError(404, 'User not found');
    return user;
  }

  async resetPassword(id: number, password: string): Promise<void> {
    const hash = await this.passwords.hash(password);
    if (!(await this.users.resetPassword(id, hash))) throw new HttpError(404, 'User not found');
  }

  private async assertRole(roleId: number): Promise<void> {
    if (!(await this.users.roleExists(roleId))) throw new HttpError(400, 'Selected role does not exist');
  }
}
