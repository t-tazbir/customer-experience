import { createHash, randomBytes } from 'node:crypto';
import type { AuthRepository, AuthUser, PasswordVerifier } from '../auth/auth.types';
import { HttpError } from '../../utils/http-error';
import type { AccountRepository } from './account.repository';
import type { SmtpMailer } from './smtp-mailer';

export interface PasswordHasher { hash(value:string):Promise<string>; }
export class AccountService {
  constructor(private readonly users:AuthRepository,private readonly repository:AccountRepository,
    private readonly verifier:PasswordVerifier,private readonly hasher:PasswordHasher,
    private readonly mailer:SmtpMailer,private readonly config:{smtpConfigured:boolean;ttlMinutes:number;frontendOrigin:string}){}
  async updateProfile(userId:number,email:string,fullName:string):Promise<AuthUser>{
    const current=await this.users.findById?.(userId);
    if(!current||!current.isActive)throw new HttpError(401,'Authentication required');
    try{
      if(!await this.repository.updateProfile(userId,email.trim().toLowerCase(),fullName.trim()))throw new HttpError(404,'User not found');
    }catch(error){if(typeof error==='object'&&error!==null&&'code' in error&&error.code==='ER_DUP_ENTRY')throw new HttpError(409,'Email address is already in use');throw error}
    const {passwordHash:_passwordHash,isActive:_isActive,...safeUser}=current;
    return {...safeUser,email:email.trim().toLowerCase(),fullName:fullName.trim()};
  }
  async changePassword(userId:number,currentPassword:string,newPassword:string):Promise<AuthUser>{
    const user=await this.users.findById?.(userId);
    if(!user||!user.isActive)throw new HttpError(401,'Authentication required');
    if(!await this.verifier.verify(user.passwordHash,currentPassword))throw new HttpError(400,'Current password is incorrect');
    if(currentPassword===newPassword)throw new HttpError(400,'New password must differ from current password');
    await this.repository.changePassword(userId,await this.hasher.hash(newPassword));
    const {passwordHash:_passwordHash,isActive:_isActive,...safeUser}=user;return safeUser;
  }
  async requestReset(email:string):Promise<void>{
    if(!this.config.smtpConfigured)return;
    try{
      const user=await this.users.findByEmail(email);
      if(!user||!user.isActive)return;
      const token=randomBytes(32).toString('hex');const tokenHash=createHash('sha256').update(token).digest('hex');
      await this.repository.createResetToken(user.id,tokenHash,this.config.ttlMinutes);
      const link=`${this.config.frontendOrigin}/#reset-token=${token}`;
      await this.mailer.sendPasswordReset(user.email,link);
    }catch{ /* Never log or return a reset token or disclose whether an account exists. */ }
  }
  async resetPassword(token:string,password:string):Promise<void>{
    const tokenHash=createHash('sha256').update(token).digest('hex');
    if(!await this.repository.resetPassword(tokenHash,await this.hasher.hash(password)))throw new HttpError(400,'Reset token is invalid or expired');
  }
}
