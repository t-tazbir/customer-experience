import type { AuthRepository, AuthUser, PasswordVerifier } from './auth.types';
import { HttpError } from '../../utils/http-error';

export class AuthService {
  constructor(private readonly users: AuthRepository, private readonly passwords: PasswordVerifier) {}

  async authenticate(email: string, password: string): Promise<AuthUser> {
    const user = await this.users.findByEmail(email);
    const passwordMatches = user ? await this.passwords.verify(user.passwordHash, password) : false;
    if (!user || !passwordMatches || !user.isActive) throw new HttpError(401, 'Invalid email or password');
    const { passwordHash: _passwordHash, isActive: _isActive, ...publicUser } = user;
    return publicUser;
  }
}
