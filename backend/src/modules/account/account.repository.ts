import type { Pool, RowDataPacket } from 'mysql2/promise';

interface ResetRow extends RowDataPacket { id:number; user_id:number; }
export class AccountRepository {
  constructor(private readonly pool:Pool){}
  async updateProfile(userId:number,email:string,fullName:string):Promise<boolean>{
    await this.pool.execute('UPDATE users SET email=?,name=? WHERE id=?',[email,fullName,userId]);
    return true;
  }
  async createResetToken(userId:number,tokenHash:string,ttlMinutes:number):Promise<void>{
    const connection=await this.pool.getConnection();
    try{await connection.beginTransaction();await connection.execute('UPDATE password_reset_tokens SET used_at=UTC_TIMESTAMP() WHERE user_id=? AND used_at IS NULL',[userId]);await connection.execute('INSERT INTO password_reset_tokens (user_id,token_hash,expires_at) VALUES (?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL ? MINUTE))',[userId,tokenHash,ttlMinutes]);await connection.commit()}
    catch(error){await connection.rollback();throw error}finally{connection.release()}
  }
  async changePassword(userId:number,passwordHash:string):Promise<void>{
    const connection=await this.pool.getConnection();
    try{await connection.beginTransaction();await connection.execute('UPDATE users SET password=? WHERE id=?',[passwordHash,userId]);await connection.execute('UPDATE password_reset_tokens SET used_at=UTC_TIMESTAMP() WHERE user_id=? AND used_at IS NULL',[userId]);await connection.execute("DELETE FROM sessions WHERE JSON_UNQUOTE(JSON_EXTRACT(data,'$.user.id'))=?",[String(userId)]);await connection.commit()}
    catch(error){await connection.rollback();throw error}finally{connection.release()}
  }
  async resetPassword(tokenHash:string,passwordHash:string):Promise<boolean>{
    const connection=await this.pool.getConnection();
    try{
      await connection.beginTransaction();const [rows]=await connection.execute<ResetRow[]>(`SELECT id,user_id FROM password_reset_tokens
        WHERE token_hash=? AND used_at IS NULL AND expires_at>UTC_TIMESTAMP() FOR UPDATE`,[tokenHash]);const token=rows[0];
      if(!token){await connection.rollback();return false}
      await connection.execute('UPDATE users SET password=? WHERE id=?',[passwordHash,token.user_id]);
      await connection.execute('UPDATE password_reset_tokens SET used_at=UTC_TIMESTAMP() WHERE id=?',[token.id]);
      await connection.execute('UPDATE password_reset_tokens SET used_at=UTC_TIMESTAMP() WHERE user_id=? AND id<>? AND used_at IS NULL',[token.user_id,token.id]);
      await connection.execute("DELETE FROM sessions WHERE JSON_UNQUOTE(JSON_EXTRACT(data,'$.user.id'))=?",[String(token.user_id)]);
      await connection.commit();return true;
    }catch(error){await connection.rollback();throw error}finally{connection.release()}
  }
}
