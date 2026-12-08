export const ROLES = ['Admin', 'CX Employee', 'CX Manager', 'Management'] as const;
export type RoleName = typeof ROLES[number];
export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: RoleName;
}
export interface UserCredential extends AuthUser {
  passwordHash: string;
  isActive: boolean;
}
export interface AuthRepository {
  findByEmail(email: string): Promise<UserCredential | null>;
  findById?(id: number): Promise<UserCredential | null>;
}
export interface PasswordVerifier {
  verify(hash: string, password: string): Promise<boolean>;
}
