import 'express-session';
import type { AuthUser } from '../modules/auth/auth.types';

declare module 'express-session' {
  interface SessionData {
    user?: AuthUser;
  }
}
