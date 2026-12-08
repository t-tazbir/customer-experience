export interface UserView {
  id: number;
  email: string;
  fullName: string;
  roleId: number;
  role: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserRole {
  id: number;
  name: string;
  description: string | null;
}

export interface UserFilters {
  search?: string;
  roleId?: number;
  status?: 'active' | 'inactive';
  page: number;
  pageSize: number;
}

export interface NewUser {
  email: string;
  fullName: string;
  roleId: number;
  passwordHash: string;
}

export interface UserRepository {
  list(filters: UserFilters): Promise<{ users: UserView[]; total: number }>;
  findById(id: number): Promise<UserView | null>;
  listRoles(): Promise<UserRole[]>;
  roleExists(roleId: number): Promise<boolean>;
  emailExists(email: string, exceptId?: number): Promise<boolean>;
  create(input: NewUser): Promise<UserView>;
  update(id: number, input: { email: string; fullName: string; roleId: number }): Promise<UserView | null>;
  setActive(id: number, isActive: boolean): Promise<UserView | null>;
  resetPassword(id: number, passwordHash: string): Promise<boolean>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
}
