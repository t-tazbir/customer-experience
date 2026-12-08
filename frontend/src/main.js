import './style.css';
import Chart from 'chart.js/auto';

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
  { label: 'ADMINISTRATION', items: [['Users', 'users'], ['Roles', 'users'], ['Settings', 'settings']] }
];

function sidebar() {
  return `<aside id="sidebar" class="fixed inset-y-0 left-0 z-30 flex w-[264px] -translate-x-full flex-col bg-slate-950 text-white transition-transform lg:translate-x-0">
    <div class="flex h-[76px] items-center gap-3 border-b border-white/10 px-6">
      <div class="grid h-9 w-9 place-items-center rounded-xl bg-sky-500 font-bold text-white">CX</div>
      <div><div class="text-sm font-semibold tracking-wide">CX TRACKING</div><div class="mt-0.5 text-[10px] uppercase tracking-[.18em] text-slate-500">Issue management</div></div>
      <button id="close-sidebar" class="ml-auto text-slate-400 lg:hidden" aria-label="Close navigation">×</button>
    </div>
    <nav class="flex-1 space-y-6 overflow-y-auto px-3 py-6">${navGroups.map(group => `<div>${group.label ? `<div class="mb-2 px-3 text-[10px] font-semibold tracking-[.16em] text-slate-500">${group.label}</div>` : ''}${group.items.map(([label, glyph, active]) => `<a href="#" data-page="${label}" class="nav-link ${active ? 'active' : ''} mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium">${icon(glyph, 17)}<span>${label}</span>${label === 'Overdue Issues' ? '<span class="ml-auto rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] text-rose-300">8</span>' : ''}</a>`).join('')}</div>`).join('')}</nav>
    <div class="border-t border-white/10 p-4"><div class="flex items-center gap-3 rounded-xl bg-white/[.04] p-3"><div class="grid h-9 w-9 place-items-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-200">SA</div><div class="min-w-0 flex-1"><div class="truncate text-xs font-medium">Sarah Ahmed</div><div class="mt-1 text-[10px] text-slate-500">CX Manager</div></div><button class="text-slate-500" aria-label="Profile options">···</button></div></div>
  </aside>`;
}

const rows = [
  ['#CX-2841', 'Water leakage in master bathroom', 'Lakeview Residence', 'Mina Rahman', 'High', 'In Progress', 'Dec 08, 2026'],
  ['#CX-2840', 'AC not cooling effectively', 'The Grand Heights', 'Tanvir Hossain', 'Medium', 'Open', 'Dec 09, 2026'],
  ['#CX-2839', 'Elevator maintenance delay', 'Parkside Tower', 'Nusrat Jahan', 'High', 'Overdue', 'Dec 05, 2026'],
  ['#CX-2838', 'Parking access card issue', 'Lakeview Residence', 'Rafiul Islam', 'Low', 'Resolved', 'Dec 04, 2026'],
  ['#CX-2837', 'Noise complaint from adjacent unit', 'Crescent Bay', 'Mina Rahman', 'Medium', 'In Progress', 'Dec 10, 2026']
];
const badge = (value) => {
  const styles = { High: 'bg-rose-50 text-rose-700', Medium: 'bg-amber-50 text-amber-700', Low: 'bg-slate-100 text-slate-600', 'In Progress': 'bg-blue-50 text-blue-700', Open: 'bg-violet-50 text-violet-700', Overdue: 'bg-rose-50 text-rose-700', Resolved: 'bg-emerald-50 text-emerald-700' };
  return `<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${styles[value] || ''}">${['In Progress','Open','Overdue','Resolved'].includes(value) ? '<span class="h-1.5 w-1.5 rounded-full bg-current"></span>' : ''}${value}</span>`;
};

function dashboard() {
  return `<main class="min-w-0 flex-1 lg:ml-[264px]">
    <header class="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur md:px-8">
      <div class="flex items-center gap-3"><button id="open-sidebar" class="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Open navigation">${icon('menu')}</button><div><div class="text-[11px] text-slate-400">Workspace <span class="mx-1">/</span> <span class="text-slate-600">Overview</span></div><div class="mt-0.5 text-sm font-semibold">Dashboard</div></div></div>
      <div class="flex items-center gap-2 sm:gap-4"><button class="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-500 md:flex">${icon('search', 15)} Search issues <kbd class="ml-7 rounded border border-slate-200 px-1.5 py-0.5 text-[10px]">⌘ K</kbd></button><button class="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Notifications">${icon('bell')}<span class="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border-2 border-white bg-rose-500"></span></button><div class="h-8 w-px bg-slate-200"></div><button id="profile-toggle" class="flex items-center gap-2" aria-label="Open user profile menu"><div class="grid h-8 w-8 place-items-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">SA</div><span class="hidden text-left sm:block"><span class="block text-xs font-medium">Sarah Ahmed</span><span class="block text-[10px] text-slate-400">CX Manager</span></span><span class="hidden text-slate-400 sm:block">⌄</span></button></div>
    </header>
    <div class="mx-auto max-w-[1500px] p-5 md:p-8">
      <div class="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p class="text-xs font-medium text-sky-700">MONDAY, DECEMBER 7, 2026</p><h1 class="mt-2 text-2xl font-semibold tracking-tight text-slate-900">Good morning, Sarah <span>👋</span></h1><p class="mt-1.5 text-sm text-slate-500">Here’s what’s happening with customer issues today.</p></div><button class="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-sm hover:bg-slate-700" id="create-issue">＋ <span>Create new issue</span></button></div>
      <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        ${[['Total Issues','248','↑ 12.8%','vs. last month','blue','issue'],['Open Issues','36','↑ 4.2%','vs. last month','violet','clock'],['Overdue','8','↓ 2.1%','vs. last month','rose','issue'],['Resolved This Month','52','↑ 18.6%','vs. last month','emerald','chart']].map(([title,val,trend,caption,color,glyph]) => { const tones = { blue: 'bg-sky-50 text-sky-600', violet: 'bg-violet-50 text-violet-600', rose: 'bg-rose-50 text-rose-600', emerald: 'bg-emerald-50 text-emerald-600' }; return `<article class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,.03)]"><div class="flex items-start justify-between"><span class="text-xs font-medium text-slate-500">${title}</span><span class="rounded-lg p-2 ${tones[color]}">${icon(glyph,16)}</span></div><div class="mt-4 flex items-end justify-between"><span class="text-[28px] font-semibold tracking-tight text-slate-900">${val}</span><span class="mb-1 flex items-center gap-1 text-[10px] font-medium text-emerald-600">${trend} <span class="font-normal text-slate-400">${caption}</span></span></div></article>`; }).join('')}
      </section>
      <section class="mt-5 grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <article class="rounded-xl border border-slate-200/80 bg-white p-5 md:p-6"><div class="flex flex-wrap items-start justify-between gap-3"><div><h2 class="text-sm font-semibold">Issue trends</h2><p class="mt-1 text-xs text-slate-400">Issue volume over the last 30 days</p></div><select class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"><option>Last 30 days</option></select></div><div class="mt-5 h-[220px]"><canvas id="trend-chart" aria-label="Issue trend chart"></canvas></div></article>
        <article class="rounded-xl border border-slate-200/80 bg-white p-5 md:p-6"><div class="flex items-start justify-between"><div><h2 class="text-sm font-semibold">Issues by category</h2><p class="mt-1 text-xs text-slate-400">Current open issue breakdown</p></div><button class="text-slate-400">···</button></div><div class="mx-auto mt-2 h-[170px] max-w-[210px]"><canvas id="category-chart" aria-label="Issues by category chart"></canvas></div><div class="mt-3 grid grid-cols-2 gap-y-3 text-[11px]">${[['Maintenance','#0ea5e9','42%'],['Facilities','#6366f1','26%'],['Billing','#a78bfa','18%'],['Other','#cbd5e1','14%']].map(([n,c,v])=>`<div class="flex items-center gap-2 text-slate-500"><i class="h-2 w-2 rounded-full" style="background:${c}"></i>${n}<span class="ml-auto mr-2 font-medium text-slate-700">${v}</span></div>`).join('')}</div></article>
      </section>
      <section class="mt-5 overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,.03)]"><div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 md:px-6"><div><h2 class="text-sm font-semibold">Recent issues</h2><p class="mt-1 text-xs text-slate-400">Latest updates across your portfolio</p></div><a class="flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-900" href="#" data-page="All Issues">View all issues ${icon('chevron',14)}</a></div><div class="overflow-x-auto"><table class="w-full min-w-[800px] text-left"><thead class="bg-slate-50/70 text-[10px] uppercase tracking-wider text-slate-400"><tr>${['Issue','Project','Assigned to','Priority','Status','Due date',''].map(x=>`<th class="px-5 py-3 font-medium">${x}</th>`).join('')}</tr></thead><tbody class="divide-y divide-slate-100">${rows.map(([id,title,project,assignee,priority,status,due])=>`<tr class="hover:bg-slate-50/70"><td class="px-5 py-3.5"><div class="text-[10px] font-medium text-sky-700">${id}</div><div class="mt-1 max-w-[240px] truncate text-xs font-medium text-slate-800">${title}</div></td><td class="px-5 py-3.5 text-xs text-slate-600">${project}</td><td class="px-5 py-3.5"><div class="flex items-center gap-2 text-xs text-slate-600"><span class="grid h-6 w-6 place-items-center rounded-full bg-slate-100 text-[9px] font-medium text-slate-600">${assignee.split(' ').map(x=>x[0]).join('')}</span>${assignee}</div></td><td class="px-5 py-3.5">${badge(priority)}</td><td class="px-5 py-3.5">${badge(status)}</td><td class="px-5 py-3.5 text-xs text-slate-500">${due}</td><td class="px-5 py-3.5 text-right text-slate-400">···</td></tr>`).join('')}</tbody></table></div><div class="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 text-[11px] text-slate-400"><span>Showing <strong class="font-medium text-slate-600">1–5</strong> of 248 issues</span><div class="flex gap-1"><button class="rounded border border-slate-200 px-2.5 py-1 text-slate-500">Previous</button><button class="rounded border border-slate-200 px-2.5 py-1 text-slate-500">Next</button></div></div></section>
      <footer class="py-6 text-center text-[10px] text-slate-400">CX Issue Tracking System <span class="mx-1.5">·</span> Internal use only <span class="mx-1.5">·</span> v0.1.0</footer>
    </div>
  </main>`;
}

function renderWorkspace() {
document.querySelector('#app').innerHTML = `${sidebar()}<div id="mobile-scrim" class="fixed inset-0 z-20 hidden bg-slate-950/40 lg:hidden"></div>${dashboard()}`;
const side = document.querySelector('#sidebar');
const scrim = document.querySelector('#mobile-scrim');
const closeNav = () => { side.classList.add('-translate-x-full'); scrim.classList.add('hidden'); };
document.querySelector('#open-sidebar').addEventListener('click', () => { side.classList.remove('-translate-x-full'); scrim.classList.remove('hidden'); });
document.querySelector('#close-sidebar').addEventListener('click', closeNav);
scrim.addEventListener('click', closeNav);
document.querySelectorAll('[data-page]').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  const page = link.dataset.page;
  if (page === 'Dashboard') return;
  alert(`${page} is not implemented yet.`);
  closeNav();
}));
document.querySelector('#create-issue').addEventListener('click', () => alert('Create Issue is not implemented yet.'));
document.querySelector('#profile-toggle').addEventListener('click', () => {
  let menu = document.querySelector('#profile-menu');
  if (menu) { menu.remove(); return; }
  menu = document.createElement('div');
  menu.id = 'profile-menu';
  menu.className = 'fixed right-5 top-[66px] z-40 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-xl md:right-8';
  menu.innerHTML = '<div class="border-b border-slate-100 px-3 py-2"><div class="text-xs font-medium text-slate-800">Sarah Ahmed</div><div class="mt-1 text-[10px] text-slate-400">CX Manager</div></div><button id="sign-out" class="mt-1 w-full rounded-lg px-3 py-2.5 text-left text-xs text-slate-600 hover:bg-slate-50">Sign out</button>';
  document.body.append(menu);
  document.querySelector('#sign-out').addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => undefined);
    menu.remove();
    renderLogin();
  });
});

new Chart(document.querySelector('#trend-chart'), {
  type: 'line',
  data: { labels: ['Nov 08','Nov 13','Nov 18','Nov 23','Nov 28','Dec 03','Dec 07'], datasets: [
    { label: 'Created', data: [18, 25, 20, 34, 28, 38, 31], borderColor: '#0ea5e9', backgroundColor: 'rgba(14,165,233,.08)', fill: true, tension: .38, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4 },
    { label: 'Resolved', data: [12, 17, 14, 20, 23, 25, 28], borderColor: '#8b5cf6', backgroundColor: 'transparent', tension: .38, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4 }
  ] },
  options: { maintainAspectRatio: false, interaction: { intersect: false, mode: 'index' }, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 6, boxHeight: 6, padding: 20, color: '#64748b', font: { size: 10 } } } }, scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: '#94a3b8', font: { size: 10 } } }, y: { beginAtZero: true, border: { display: false, dash: [3,4] }, grid: { color: '#f1f5f9' }, ticks: { color: '#94a3b8', font: { size: 10 }, stepSize: 10 } } } }
});
new Chart(document.querySelector('#category-chart'), {
  type: 'doughnut', data: { labels: ['Maintenance','Facilities','Billing','Other'], datasets: [{ data: [42,26,18,14], backgroundColor: ['#0ea5e9','#6366f1','#a78bfa','#e2e8f0'], borderWidth: 0, hoverOffset: 3 }] },
  options: { cutout: '76%', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: true } } }
});
}

function renderLogin() {
  document.querySelector('#app').innerHTML = `<main class="grid min-h-screen bg-white lg:grid-cols-[1.05fr_.95fr]">
    <section class="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between"><div class="absolute -right-28 -top-28 h-96 w-96 rounded-full border border-white/10"></div><div class="absolute -right-12 -top-12 h-64 w-64 rounded-full border border-white/10"></div><div class="relative flex items-center gap-3"><div class="grid h-10 w-10 place-items-center rounded-xl bg-sky-500 font-bold">CX</div><div><div class="text-sm font-semibold tracking-wide">CX TRACKING</div><div class="text-[10px] uppercase tracking-[.18em] text-slate-400">Issue management</div></div></div><div class="relative max-w-lg"><div class="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] text-slate-300"><span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span> CUSTOMER EXPERIENCE OPERATIONS</div><h1 class="text-4xl font-semibold leading-tight tracking-tight">A clearer view of every customer issue.</h1><p class="mt-5 max-w-md text-sm leading-6 text-slate-400">Track follow-ups, coordinate teams, and turn customer feedback into better experiences.</p><div class="mt-10 grid max-w-sm grid-cols-3 gap-5 border-t border-white/10 pt-6"><div><div class="text-xl font-semibold">248</div><div class="mt-1 text-[10px] text-slate-400">Tracked issues</div></div><div><div class="text-xl font-semibold">94%</div><div class="mt-1 text-[10px] text-slate-400">On-time follow-up</div></div><div><div class="text-xl font-semibold">4.8<span class="text-amber-400">★</span></div><div class="mt-1 text-[10px] text-slate-400">CX score</div></div></div></div><div class="relative text-[10px] text-slate-500">© 2026 CX Issue Tracking System <span class="mx-2">·</span> Internal use only</div></section>
    <section class="flex items-center justify-center px-6 py-12"><div class="w-full max-w-[380px]"><div class="mb-10 flex items-center gap-3 lg:hidden"><div class="grid h-10 w-10 place-items-center rounded-xl bg-sky-500 font-bold text-white">CX</div><div class="text-sm font-semibold">CX TRACKING</div></div><div class="mb-8"><p class="text-xs font-medium text-sky-700">WELCOME BACK</p><h2 class="mt-2 text-2xl font-semibold tracking-tight">Sign in to your account</h2><p class="mt-2 text-sm text-slate-500">Enter your work credentials to access the CX workspace.</p></div><form id="login-form" class="space-y-5"><label class="block"><span class="mb-2 block text-xs font-medium text-slate-700">Work email</span><input name="email" type="email" autocomplete="username" required placeholder="name@company.com" class="w-full rounded-lg border border-slate-200 px-3.5 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10"></label><label class="block"><span class="mb-2 block text-xs font-medium text-slate-700">Password</span><input name="password" type="password" autocomplete="current-password" required placeholder="Enter your password" class="w-full rounded-lg border border-slate-200 px-3.5 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10"></label><p id="login-error" class="hidden rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700"></p><button id="login-submit" class="w-full rounded-lg bg-slate-900 py-3 text-sm font-medium text-white transition hover:bg-slate-700">Sign in <span class="ml-1">→</span></button></form><div class="mt-6 flex items-center justify-center gap-2 text-[11px] text-slate-400">${icon('settings',14)} Authorized CX personnel only</div></div></section></main>`;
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
      renderWorkspace();
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.remove('hidden');
      button.disabled = false;
      button.textContent = 'Sign in →';
    }
  });
}

fetch('/api/auth/me', { credentials: 'include' }).then(response => response.ok ? renderWorkspace() : renderLogin()).catch(renderLogin);
