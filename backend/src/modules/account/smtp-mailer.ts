import { connect as connectTls } from 'node:tls';
import { connect as connectNet, type Socket } from 'node:net';

export interface SmtpOptions { host:string; port:number; secure:boolean; user:string; password:string; from:string; }

/** Minimal implicit-TLS SMTP client for a single password-reset message. */
export class SmtpMailer {
  constructor(private readonly options:SmtpOptions) {}
  async sendPasswordReset(to:string,link:string):Promise<void>{
    const {host,port,secure,user,password,from}=this.options;
    if(!host) throw new Error('SMTP is not configured');
    if(Boolean(user)!==Boolean(password)) throw new Error('SMTP username and password must be configured together');
    if(!secure&&user) throw new Error('SMTP authentication requires TLS');
    const socket:Socket=secure?connectTls({host,port,servername:host}):connectNet({host,port});socket.setEncoding('utf8');
    let buffered='';const waiters:Array<(response:string)=>void>=[];const responses:string[]=[];
    socket.on('data',(chunk:string)=>{buffered+=chunk;while(/(?:^|\r\n)\d{3} [^\r\n]*\r\n/.test(buffered)){const match=buffered.match(/(?:^|\r\n)\d{3} [^\r\n]*\r\n/);if(!match)break;const end=(match.index??0)+match[0].length;const response=buffered.slice(0,end);buffered=buffered.slice(end);const waiter=waiters.shift();if(waiter)waiter(response);else responses.push(response)}});
    const read=()=>new Promise<string>((resolve,reject)=>{const existing=responses.shift();if(existing){resolve(existing);return}const timer=setTimeout(()=>reject(new Error('SMTP response timed out')),15000);waiters.push((value)=>{clearTimeout(timer);resolve(value)});socket.once('error',reject)});
    const expect=async(code:string)=>{const response=await read();if(!response.startsWith(code))throw new Error(`SMTP server rejected a command (${response.slice(0,3)})`)};
    const command=async(value:string,code:string)=>{socket.write(`${value}\r\n`);await expect(code)};
    try{
      await expect('220');await command('EHLO cx-issue.local','250');
      if(user&&password){await command('AUTH LOGIN','334');await command(Buffer.from(user).toString('base64'),'334');await command(Buffer.from(password).toString('base64'),'235')}
      await command(`MAIL FROM:<${from}>`,'250');await command(`RCPT TO:<${to}>`,'250');await command('DATA','354');
      const subject='CX Issue Tracking password reset';
      const body=`Hello,\r\n\r\nUse this link to reset your CX Issue Tracking password. It expires after the configured reset period:\r\n${link}\r\n\r\nIf you did not request a reset, you can ignore this email.`;
      const message=[`From: <${from}>`,`To: <${to}>`,`Subject: ${subject}`,'MIME-Version: 1.0','Content-Type: text/plain; charset=utf-8','',body].join('\r\n').replace(/^\./gm,'..');
      socket.write(`${message}\r\n.\r\n`);await expect('250');socket.write('QUIT\r\n');socket.end();
    }catch(error){socket.destroy();throw error}
  }
}
