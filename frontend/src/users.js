const esc = (value = '') => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const roleColor = role => ({ Admin: 'bg-violet-50 text-violet-700', 'CX Manager': 'bg-blue-50 text-blue-700', 'CX Employee': 'bg-sky-50 text-sky-700', Management: 'bg-slate-100 text-slate-700' }[role] || 'bg-slate-100 text-slate-700');
const pill = (value, tone) => `<span class="rounded-full px-2.5 py-1 text-[11px] font-medium ${tone}">${esc(value)}</span>`;

async function api(path, options = {}) {
  const response = await fetch(path, { credentials: 'include', ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'Request failed. Please try again.');
  return body;
}

export function renderUsersPage({ user, sidebarHtml, onDashboard }) {
  const root = document.querySelector('#app');
  root.innerHTML = `${sidebarHtml}<div id="users-scrim" class="fixed inset-0 z-20 hidden bg-slate-950/40 lg:hidden"></div><main class="min-w-0 flex-1 lg:ml-[264px]"><header class="flex h-[76px] items-center justify-between border-b border-slate-200 bg-white px-5 md:px-8"><div class="flex items-center gap-3"><button id="users-open-nav" class="rounded-lg p-2 text-slate-500 lg:hidden" aria-label="Open navigation">☰</button><div><div class="text-[11px] text-slate-400">Administration / <span class="text-slate-600">Users</span></div><h1 class="mt-0.5 text-sm font-semibold">User Management</h1></div></div><div class="flex items-center gap-3"><span class="hidden text-xs text-slate-500 sm:block">${esc(user.fullName)}</span><span class="grid h-8 w-8 place-items-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">${esc(user.fullName.split(/\s+/).map(part => part[0]).slice(0,2).join('').toUpperCase())}</span></div></header>
  <div class="mx-auto max-w-[1400px] p-5 md:p-8"><div class="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p class="text-xs font-medium text-sky-700">ADMINISTRATION</p><h2 class="mt-2 text-2xl font-semibold tracking-tight">Users</h2><p class="mt-1.5 text-sm text-slate-500">Manage employee access, roles, and account status.</p></div><button id="add-user" class="rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-700">＋ Add user</button></div>
  <section class="overflow-hidden rounded-xl border border-slate-200 bg-white"><div class="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 md:p-5"><div class="relative min-w-[220px] flex-1"><span class="absolute left-3 top-2.5 text-slate-400">⌕</span><input id="user-search" type="search" placeholder="Search name or email" class="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-xs outline-none focus:border-sky-500"></div><select id="role-filter" class="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-600"><option value="">All roles</option></select><select id="status-filter" class="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-600"><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div><div id="user-notice" class="hidden px-5 pt-4 text-xs"></div><div id="user-table-wrap" class="overflow-x-auto"><div class="p-12 text-center text-sm text-slate-400">Loading users…</div></div><div class="flex items-center justify-between border-t border-slate-100 px-5 py-4 text-[11px] text-slate-400"><span id="user-count">&nbsp;</span><div class="flex gap-2"><button id="users-prev" class="rounded border border-slate-200 px-3 py-1.5 disabled:opacity-40">Previous</button><button id="users-next" class="rounded border border-slate-200 px-3 py-1.5 disabled:opacity-40">Next</button></div></div></section><p class="py-6 text-center text-[10px] text-slate-400">CX Issue Tracking System · Internal use only</p></div></main><dialog id="user-dialog" class="w-[min(560px,calc(100%-2rem))] rounded-2xl border border-slate-200 p-0 shadow-2xl backdrop:bg-slate-950/40"><div id="dialog-content"></div></dialog>`;

  const sidebar = root.querySelector('#sidebar');
  const scrim = root.querySelector('#users-scrim');
  root.querySelector('#users-open-nav').addEventListener('click', () => { sidebar.classList.remove('-translate-x-full'); scrim.classList.remove('hidden'); });
  scrim.addEventListener('click', () => { sidebar.classList.add('-translate-x-full'); scrim.classList.add('hidden'); });
  root.querySelectorAll('[data-page]').forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    const page = link.dataset.page;
    sidebar.classList.add('-translate-x-full'); scrim.classList.add('hidden');
    if (page === 'Dashboard') onDashboard();
    else if (page !== 'Users') window.alert(`${page} is not implemented yet.`);
  }));

  const state = { page: 1, pageSize: 20, total: 0, roles: [], query: '', roleId: '', status: '' };
  const notice = (message, error = false) => {
    const node = root.querySelector('#user-notice');
    node.textContent = message;
    node.className = `px-5 pt-4 text-xs ${error ? 'text-rose-700' : 'text-emerald-700'}`;
    window.setTimeout(() => node.classList.add('hidden'), 4500);
  };
  const dialog = root.querySelector('#user-dialog');
  const dialogContent = root.querySelector('#dialog-content');
  const closeDialog = () => dialog.close();
  const formShell = (title, body, submitLabel) => `<form id="user-form"><div class="flex items-start justify-between border-b border-slate-100 px-6 py-5"><div><h3 class="text-base font-semibold">${title}</h3><p class="mt-1 text-xs text-slate-500">All fields marked required must be completed.</p></div><button type="button" class="dialog-close text-xl text-slate-400" aria-label="Close">×</button></div><div class="space-y-4 px-6 py-5">${body}<p id="dialog-error" class="hidden rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700"></p></div><div class="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4"><button type="button" class="dialog-close rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">Cancel</button><button class="rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white">${submitLabel}</button></div></form>`;
  const bindClose = () => dialogContent.querySelectorAll('.dialog-close').forEach(button => button.addEventListener('click', closeDialog));
  const showForm = async (mode, existing = {}) => {
    const roleOptions = state.roles.map(role => `<option value="${role.id}" ${role.id === existing.roleId ? 'selected' : ''}>${esc(role.name)}</option>`).join('');
    const passwordField = mode === 'create' ? `<label class="block"><span class="mb-1.5 block text-xs font-medium">Temporary password</span><input name="password" type="password" minlength="12" maxlength="128" required class="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm" placeholder="At least 12 characters"></label>` : '';
    dialogContent.innerHTML = formShell(mode === 'create' ? 'Add user' : 'Edit user', `<label class="block"><span class="mb-1.5 block text-xs font-medium">Full name</span><input name="fullName" required minlength="2" maxlength="160" value="${esc(existing.fullName || '')}" class="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"></label><label class="block"><span class="mb-1.5 block text-xs font-medium">Work email</span><input name="email" type="email" required maxlength="254" value="${esc(existing.email || '')}" class="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"></label><label class="block"><span class="mb-1.5 block text-xs font-medium">Role</span><select name="roleId" required class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm">${roleOptions}</select></label>${passwordField}`, mode === 'create' ? 'Create user' : 'Save changes');
    bindClose();
    dialogContent.querySelector('#user-form').addEventListener('submit', async event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const payload = { fullName: form.get('fullName'), email: form.get('email'), roleId: Number(form.get('roleId')) };
      if (mode === 'create') payload.password = form.get('password');
      const button = event.currentTarget.querySelector('button[type="submit"], button:not([type])');
      button.disabled = true;
      try {
        await api(mode === 'create' ? '/api/users' : `/api/users/${existing.id}`, { method: mode === 'create' ? 'POST' : 'PUT', body: JSON.stringify(payload) });
        closeDialog(); notice(mode === 'create' ? 'User created successfully.' : 'User details updated.'); await loadUsers();
      } catch (error) { const box = dialogContent.querySelector('#dialog-error'); box.textContent = error.message; box.classList.remove('hidden'); button.disabled = false; }
    });
    dialog.showModal();
  };
  const showDetails = async userRow => {
    dialogContent.innerHTML = '<div class="p-10 text-center text-sm text-slate-400">Loading user details…</div>';
    dialog.showModal();
    try { userRow = (await api(`/api/users/${userRow.id}`)).data; }
    catch (error) { dialogContent.innerHTML = `<div class="p-6 text-sm text-rose-700">${esc(error.message)}<button class="dialog-close ml-4 text-slate-500">Close</button></div>`; bindClose(); return; }
    dialogContent.innerHTML = `<div class="flex items-start justify-between border-b border-slate-100 px-6 py-5"><div><h3 class="text-base font-semibold">User details</h3><p class="mt-1 text-xs text-slate-500">Account information</p></div><button class="dialog-close text-xl text-slate-400">×</button></div><dl class="grid grid-cols-2 gap-x-5 gap-y-5 px-6 py-6 text-xs"><div><dt class="text-slate-400">Full name</dt><dd class="mt-1.5 font-medium">${esc(userRow.fullName)}</dd></div><div><dt class="text-slate-400">Email</dt><dd class="mt-1.5 font-medium">${esc(userRow.email)}</dd></div><div><dt class="text-slate-400">Role</dt><dd class="mt-1.5">${pill(userRow.role, roleColor(userRow.role))}</dd></div><div><dt class="text-slate-400">Status</dt><dd class="mt-1.5">${pill(userRow.isActive ? 'Active' : 'Inactive', userRow.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600')}</dd></div><div><dt class="text-slate-400">Created</dt><dd class="mt-1.5">${esc(new Date(userRow.createdAt).toLocaleString())}</dd></div><div><dt class="text-slate-400">Updated</dt><dd class="mt-1.5">${esc(new Date(userRow.updatedAt).toLocaleString())}</dd></div></dl><div class="flex justify-end border-t border-slate-100 bg-slate-50/60 px-6 py-4"><button class="dialog-close rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs">Close</button></div>`;
    bindClose(); dialog.showModal();
  };
  const confirmAction = (title, message, actionLabel, action) => {
    dialogContent.innerHTML = `<div class="p-6"><h3 class="text-base font-semibold">${title}</h3><p class="mt-2 text-sm leading-6 text-slate-500">${message}</p><p id="dialog-error" class="mt-3 hidden text-xs text-rose-700"></p><div class="mt-6 flex justify-end gap-2"><button class="dialog-close rounded-lg border border-slate-200 px-4 py-2.5 text-xs">Cancel</button><button id="confirm-action" class="rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white">${actionLabel}</button></div></div>`;
    bindClose();
    dialogContent.querySelector('#confirm-action').addEventListener('click', async event => { event.currentTarget.disabled = true; try { await action(); closeDialog(); notice(`${actionLabel} completed.`); await loadUsers(); } catch (error) { const box = dialogContent.querySelector('#dialog-error'); box.textContent = error.message; box.classList.remove('hidden'); event.currentTarget.disabled = false; } });
    dialog.showModal();
  };
  const showReset = row => {
    dialogContent.innerHTML = formShell(`Reset password · ${esc(row.fullName)}`, '<label class="block"><span class="mb-1.5 block text-xs font-medium">New temporary password</span><input name="password" type="password" minlength="12" maxlength="128" required class="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"></label>', 'Reset password');
    bindClose();
    dialogContent.querySelector('#user-form').addEventListener('submit', async event => { event.preventDefault(); const password = new FormData(event.currentTarget).get('password'); const button = event.currentTarget.querySelector('button:not([type])'); button.disabled = true; try { await api(`/api/users/${row.id}/reset-password`, { method: 'POST', body: JSON.stringify({ password }) }); closeDialog(); notice('Password reset successfully.'); } catch (error) { const box = dialogContent.querySelector('#dialog-error'); box.textContent = error.message; box.classList.remove('hidden'); button.disabled = false; } });
    dialog.showModal();
  };
  const renderRows = users => {
    const wrap = root.querySelector('#user-table-wrap');
    if (!users.length) { wrap.innerHTML = '<div class="p-12 text-center"><div class="text-sm font-medium text-slate-700">No users found</div><p class="mt-1 text-xs text-slate-400">Try changing your search or filters.</p></div>'; return; }
    wrap.innerHTML = `<table class="w-full min-w-[850px] text-left"><thead class="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400"><tr>${['User','Role','Status','Created','Actions'].map(label => `<th class="px-5 py-3 font-medium">${label}</th>`).join('')}</tr></thead><tbody class="divide-y divide-slate-100">${users.map(row => `<tr class="hover:bg-slate-50/70"><td class="px-5 py-3.5"><div class="text-xs font-medium text-slate-800">${esc(row.fullName)}</div><div class="mt-1 text-[11px] text-slate-400">${esc(row.email)}</div></td><td class="px-5 py-3.5">${pill(row.role, roleColor(row.role))}</td><td class="px-5 py-3.5">${pill(row.isActive ? 'Active' : 'Inactive', row.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600')}</td><td class="px-5 py-3.5 text-xs text-slate-500">${esc(new Date(row.createdAt).toLocaleDateString())}</td><td class="px-5 py-3.5"><div class="flex items-center gap-2"><button data-action="view" data-id="${row.id}" class="text-xs font-medium text-sky-700">View</button><button data-action="edit" data-id="${row.id}" class="text-xs font-medium text-slate-600">Edit</button><button data-action="reset" data-id="${row.id}" class="text-xs font-medium text-slate-600">Reset</button><button data-action="status" data-id="${row.id}" class="text-xs font-medium ${row.isActive ? 'text-rose-700' : 'text-emerald-700'}">${row.isActive ? 'Deactivate' : 'Activate'}</button></div></td></tr>`).join('')}</tbody></table>`;
    wrap.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', async () => {
      const row = users.find(item => item.id === Number(button.dataset.id));
      if (button.dataset.action === 'view') return showDetails(row);
      if (button.dataset.action === 'edit') return showForm('edit', row);
      if (button.dataset.action === 'reset') return showReset(row);
      const isActive = !row.isActive;
      confirmAction(`${isActive ? 'Activate' : 'Deactivate'} ${esc(row.fullName)}?`, isActive ? 'This user will be able to sign in again.' : 'This user will no longer be able to sign in.', isActive ? 'Activate user' : 'Deactivate user', () => api(`/api/users/${row.id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive }) }));
    }));
  };
  const loadUsers = async () => {
    const wrap = root.querySelector('#user-table-wrap');
    wrap.innerHTML = '<div class="p-12 text-center text-sm text-slate-400">Loading users…</div>';
    const params = new URLSearchParams({ page: String(state.page), pageSize: String(state.pageSize) });
    if (state.query) params.set('search', state.query);
    if (state.roleId) params.set('roleId', state.roleId);
    if (state.status) params.set('status', state.status);
    try {
      const result = await api(`/api/users?${params}`);
      state.total = result.pagination.total;
      renderRows(result.data);
      const first = state.total ? (state.page - 1) * state.pageSize + 1 : 0;
      root.querySelector('#user-count').textContent = `Showing ${first}–${Math.min(state.page * state.pageSize, state.total)} of ${state.total} users`;
      root.querySelector('#users-prev').disabled = state.page <= 1;
      root.querySelector('#users-next').disabled = state.page * state.pageSize >= state.total;
    } catch (error) { wrap.innerHTML = `<div class="p-12 text-center"><p class="text-sm text-rose-700">${esc(error.message)}</p><button id="users-retry" class="mt-3 text-xs font-medium text-sky-700">Try again</button></div>`; wrap.querySelector('#users-retry').addEventListener('click', loadUsers); }
  };

  root.querySelector('#add-user').addEventListener('click', () => showForm('create'));
  root.querySelector('#users-prev').addEventListener('click', () => { state.page -= 1; loadUsers(); });
  root.querySelector('#users-next').addEventListener('click', () => { state.page += 1; loadUsers(); });
  let searchTimer;
  root.querySelector('#user-search').addEventListener('input', event => { const value = event.currentTarget.value.trim(); clearTimeout(searchTimer); searchTimer = setTimeout(() => { state.query = value; state.page = 1; loadUsers(); }, 250); });
  root.querySelector('#role-filter').addEventListener('change', event => { state.roleId = event.currentTarget.value; state.page = 1; loadUsers(); });
  root.querySelector('#status-filter').addEventListener('change', event => { state.status = event.currentTarget.value; state.page = 1; loadUsers(); });
  (async () => {
    try {
      const result = await api('/api/users/roles'); state.roles = result.data;
      root.querySelector('#role-filter').insertAdjacentHTML('beforeend', state.roles.map(role => `<option value="${role.id}">${esc(role.name)}</option>`).join(''));
      await loadUsers();
    } catch (error) { root.querySelector('#user-table-wrap').innerHTML = `<div class="p-12 text-center text-sm text-rose-700">${esc(error.message)}</div>`; }
  })();
}
