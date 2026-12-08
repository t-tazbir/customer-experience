import { Router } from 'express';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../../middleware/authenticate';
import { validateBody } from '../../middleware/validate';
import type { AccountService } from './account.service';

const resetLimiter=(windowMs:number,limit:number)=>rateLimit({windowMs,limit,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many password reset attempts. Please try again later.'}});
const forgotSchema=z.object({email:z.string().trim().email().max(254).transform((value)=>value.toLowerCase())}).strict();
const passwordFields={newPassword:z.string().min(12).max(128),confirmPassword:z.string().min(12).max(128)};
const resetSchema=z.object({...passwordFields,token:z.string().regex(/^[a-f0-9]{64}$/)}).strict().refine((v)=>v.newPassword===v.confirmPassword,'Passwords do not match');
const changeSchema=z.object({...passwordFields,currentPassword:z.string().min(1).max(128)}).strict().refine((v)=>v.newPassword===v.confirmPassword,'Passwords do not match');
const profileSchema=z.object({email:z.string().trim().email().max(254),fullName:z.string().trim().min(2).max(160)}).strict();

export function createAccountRouter(service:AccountService,settings:{rateLimitWindowMs:number;rateLimitMax:number}):Router{
  const router=Router();const limiter=resetLimiter(settings.rateLimitWindowMs,settings.rateLimitMax);
  router.post('/forgot-password',limiter,validateBody(forgotSchema),async(req,res,next)=>{try{await service.requestReset(req.body.email);res.json({message:'If an account exists for this email, password reset instructions will be sent.'})}catch(error){next(error)}});
  router.post('/reset-password',limiter,validateBody(resetSchema),async(req,res,next)=>{try{await service.resetPassword(req.body.token,req.body.newPassword);res.status(204).end()}catch(error){next(error)}});
  router.post('/change-password',requireAuth,validateBody(changeSchema),async(req,res,next)=>{
    try{
      const user=await service.changePassword(req.session.user!.id,req.body.currentPassword,req.body.newPassword);
      await new Promise<void>((resolve,reject)=>req.session.regenerate((error)=>error?reject(error):resolve()));
      req.session.user=user;res.json({user});
    }catch(error){next(error)}
  });
  router.put('/profile',requireAuth,validateBody(profileSchema),async(req,res,next)=>{try{const user=await service.updateProfile(req.session.user!.id,req.body.email,req.body.fullName);req.session.user=user;res.json({user})}catch(error){next(error)}});
  return router;
}
