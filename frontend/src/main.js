import './style.css';
import { renderUsersPage } from './users.js';
import { renderDashboardPage, renderBusinessPage } from './workspace.js';

const htmlEsc = (value = '') => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const icon = (name, size = 18) => {
  const paths = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    issue: '<path d="M12 3 2.8 19h18.4L12 3Z"/><path d="M12 9v4m0 3h.01"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-5 5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9L16 20.7h-3l-.3-1.8a8 8 0 0 1-1.7-.7l-1.6.8-1.6-2.2 1.3-1.2a7 7 0 0 1-.2-1.8L7.5 13l1-2.6 1.8.3a8 8 0 0 1 1.5-1l.1-1.8h3l.4 1.8a8 8 0 0 1 1.6.8l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1-.2 1.7Z"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    arrow: '<path d="M7 17 17 7M7 7h10v10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    building: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M9 21V8h6v13M7 8h.01M17 8h.01M7 12h.01M17 12h.01"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.grid}</svg>`;
};

const navGroups = [
  { label: '', items: [['Dashboard', 'grid', true]] },
  { label: 'ISSUE MANAGEMENT', items: [['All Issues', 'issue'], ['Create Issue', 'issue'], ['My Assigned Issues', 'users'], ['Follow-up Calendar', 'clock'], ['Overdue Issues', 'issue']] },
  { label: 'MASTER DATA', items: [['Projects', 'building'], ['Customers', 'users'], ['Categories', 'layers']] },
  { label: 'REPORTS', items: [['Analytics', 'chart'], ['Reports', 'chart']] },
  { label: 'ACCOUNT', items: [['My Profile', 'users'], ['Change Password', 'settings']] },
  { label: 'ADMINISTRATION', items: [['Users', 'users'], ['Roles', 'users'], ['Settings', 'settings']] }
];

function sidebar(user, activePage = 'Dashboard') {
  const groups = navGroups.map(group => ({ ...group, items: group.items.filter(([label]) => {
    if (label === 'Users') return user.role === 'Admin';
    if (user.role === 'Management' && ['Create Issue','My Assigned Issues','Follow-up Calendar','Overdue Issues','Projects','Customers','Categories','My Profile','Change Password','Users','Roles','Settings'].includes(label)) return false;
    return true;
  }) }));
  return `<aside id="sidebar" class="fixed inset-y-0 left-0 z-30 flex w-[264px] -translate-x-full flex-col bg-slate-950 text-white transition-transform lg:translate-x-0">
    <div class="flex h-[76px] items-center gap-3 border-b border-white/10 px-6">
      <div class="grid h-9 w-9 place-items-center rounded-xl bg-sky-500 font-bold text-white">CX</div>
      <div><div class="text-sm font-semibold tracking-wide">CX TRACKING</div><div class="mt-0.5 text-[10px] uppercase tracking-[.18em] text-slate-500">Issue management</div></div>
      <button id="close-sidebar" class="ml-auto text-slate-400 lg:hidden" aria-label="Close navigation">×</button>
    </div>
    <nav class="flex-1 space-y-6 overflow-y-auto px-3 py-6">${groups.map(group => `<div>${group.label ? `<div class="mb-2 px-3 text-[10px] font-semibold tracking-[.16em] text-slate-500">${group.label}</div>` : ''}${group.items.map(([label, glyph]) => `<a href="#" data-page="${label}" class="nav-link ${label === activePage ? 'active' : ''} mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium">${icon(glyph, 17)}<span>${label}</span></a>`).join('')}</div>`).join('')}</nav>
    <div class="border-t border-white/10 p-4"><div class="flex items-center gap-3 rounded-xl bg-white/[.04] p-3"><div class="grid h-9 w-9 place-items-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-200">${htmlEsc(user.fullName.split(/\s+/).map(part => part[0]).slice(0,2).join('').toUpperCase())}</div><div class="min-w-0 flex-1"><div class="truncate text-xs font-medium">${htmlEsc(user.fullName)}</div><div class="mt-1 text-[10px] text-slate-500">${htmlEsc(user.role)}</div></div></div></div>
  </aside>`;
}


function renderWorkspace(user) {
const goTo = (page) => {
  if (page === 'Dashboard') return renderDashboardPage({ user, sidebarHtml: sidebar(user, 'Dashboard'), onNavigate: goTo, onCreate: () => goTo('Create Issue') });
  if (page === 'Users' && user.role === 'Admin') return renderUsersPage({ user, sidebarHtml: sidebar(user, 'Users'), onDashboard: () => goTo('Dashboard') });
  return renderBusinessPage({ user, sidebarHtml: sidebar(user, page), page, onNavigate: goTo, onDashboard: () => goTo('Dashboard') });
};
goTo('Dashboard');
return;
}

function renderLogin() {
  document.querySelector('#app').innerHTML = `<main class="grid min-h-screen bg-white lg:grid-cols-[1.05fr_.95fr]">
    <section class="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between"><div class="absolute -right-28 -top-28 h-96 w-96 rounded-full border border-white/10"></div><div class="absolute -right-12 -top-12 h-64 w-64 rounded-full border border-white/10"></div><div class="relative flex items-center gap-3"><div class="grid h-10 w-10 place-items-center rounded-xl bg-sky-500 font-bold">CX</div><div><div class="text-sm font-semibold tracking-wide">CX TRACKING</div><div class="text-[10px] uppercase tracking-[.18em] text-slate-400">Issue management</div></div></div><div class="relative max-w-lg"><div class="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] text-slate-300"><span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span> CUSTOMER EXPERIENCE OPERATIONS</div><h1 class="text-4xl font-semibold leading-tight tracking-tight">A clearer view of every customer issue.</h1><p class="mt-5 max-w-md text-sm leading-6 text-slate-400">Track follow-ups, coordinate teams, and turn customer feedback into better experiences.</p><div class="mt-10 border-t border-white/10 pt-6 text-xs text-slate-400">Authorized internal workspace for Customer Experience teams</div></div><div class="relative text-[10px] text-slate-500">© 2026 CX Issue Tracking System <span class="mx-2">·</span> Internal use only</div></section>
    <section class="flex items-center justify-center px-6 py-12"><div class="w-full max-w-[380px]"><div class="mb-10 flex items-center gap-3 lg:hidden"><div class="grid h-10 w-10 place-items-center rounded-xl bg-sky-500 font-bold text-white">CX</div><div class="text-sm font-semibold">CX TRACKING</div></div><div class="mb-8"><p class="text-xs font-medium text-sky-700">WELCOME BACK</p><h2 class="mt-2 text-2xl font-semibold tracking-tight">Sign in to your account</h2><p class="mt-2 text-sm text-slate-500">Enter your work credentials to access the CX workspace.</p></div><form id="login-form" class="space-y-5"><label class="block"><span class="mb-2 block text-xs font-medium text-slate-700">Work email</span><input name="email" type="email" autocomplete="username" required placeholder="name@company.com" class="w-full rounded-lg border border-slate-200 px-3.5 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10"></label><label class="block"><span class="mb-2 block text-xs font-medium text-slate-700">Password</span><input name="password" type="password" autocomplete="current-password" required placeholder="Enter your password" class="w-full rounded-lg border border-slate-200 px-3.5 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10"></label><p id="login-error" class="hidden rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700"></p><button id="login-submit" class="w-full rounded-lg bg-slate-900 py-3 text-sm font-medium text-white transition hover:bg-slate-700">Sign in <span class="ml-1">→</span></button></form><button id="forgot-password" class="mt-4 w-full text-center text-xs font-medium text-sky-700">Forgot your password?</button><div class="mt-6 flex items-center justify-center gap-2 text-[11px] text-slate-400">${icon('settings',14)} Authorized CX personnel only</div></div></section></main>`;
  document.querySelector('#login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const button = document.querySelector('#login-submit');
    const errorBox = document.querySelector('#login-error');
    button.disabled = true;
    button.textContent = 'Signing in…';
    errorBox.classList.add('hidden');
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) });
      if (!response.ok) throw new Error(response.status === 401 ? 'Email or password is incorrect.' : 'Unable to sign in right now. Please try again.');
      const result = await response.json();
      renderWorkspace(result.user);
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.remove('hidden');
      button.disabled = false;
      button.textContent = 'Sign in →';
    }
  });
  document.querySelector('#forgot-password').addEventListener('click', async () => {
    const email = document.querySelector('[name="email"]').value;
    if (!email) { document.querySelector('[name="email"]').focus(); return; }
    try { await fetch('/api/auth/forgot-password', { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email}) }); alert('If an account exists for this email, reset instructions will be sent.'); }
    catch { alert('Password reset could not be requested right now.'); }
  });
}

function renderPasswordReset(token) {
  document.querySelector('#app').innerHTML = `<main class="grid min-h-screen place-items-center bg-slate-50 p-5"><form id="reset-form" class="w-full max-w-md space-y-4 rounded-xl border bg-white p-7 shadow-sm"><h1 class="text-xl font-semibold">Reset your password</h1><p class="text-sm text-slate-500">Choose a new password with at least 12 characters.</p><input name="newPassword" type="password" minlength="12" maxlength="128" required placeholder="New password" class="w-full rounded-lg border p-3"><input name="confirmPassword" type="password" minlength="12" maxlength="128" required placeholder="Confirm password" class="w-full rounded-lg border p-3"><p id="reset-error" class="hidden text-sm text-rose-700"></p><button class="w-full rounded-lg bg-slate-900 p-3 text-sm font-medium text-white">Reset password</button></form></main>`;
  document.querySelector('#reset-form').addEventListener('submit', async event => { event.preventDefault(); const f=new FormData(event.currentTarget); const error=document.querySelector('#reset-error'); error.classList.add('hidden'); try { const response=await fetch('/api/auth/reset-password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,newPassword:f.get('newPassword'),confirmPassword:f.get('confirmPassword')})}); const result=await response.json().catch(()=>({})); if(!response.ok)throw new Error(result.error||'Reset token is invalid or expired'); history.replaceState(null,'',location.pathname); alert('Password reset. Please sign in with your new password.'); renderLogin(); } catch(err) { error.textContent=err.message;error.classList.remove('hidden'); } });
}
const resetToken = location.hash.startsWith('#reset-token=') ? location.hash.slice('#reset-token='.length) : '';
if (resetToken) renderPasswordReset(resetToken);
else fetch('/api/auth/me', { credentials: 'include' }).then(async response => { if (!response.ok) return renderLogin(); const result = await response.json(); renderWorkspace(result.user); }).catch(renderLogin);
