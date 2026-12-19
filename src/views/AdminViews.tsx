import React, { useState, useEffect } from 'react';
import { Plus, ShieldCheck, Users, Bell, History, Settings, MailCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/common/Modal';
import { Avatar } from '../components/common/Avatar';
import { Pagination } from '../components/common/Pagination';
import { AuditLogItem, PERMISSION_MODULES, RoleItem, UserSummary } from '../types';
import { api } from '../services/api';

export const TeamsView: React.FC = () => {
  const { data, refresh, showToast } = useApp();
  const { can } = useAuth();
  const [userModal, setUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [alias, setAlias] = useState('');
  const [roleId, setRoleId] = useState(3);
  const [password, setPassword] = useState('');

  if (!data) return null;

  const openUserForm = (u?: UserSummary) => {
    setEditingUser(u || null);
    setFirstName(u?.first_name || '');
    setLastName(u?.last_name || '');
    setEmail(u?.email || '');
    setAlias(u?.alias || '');
    setRoleId(u?.role_id || 3);
    setPassword('');
    setUserModal(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingUser) {
      await api.put(`/api/users/${editingUser.id}`, {
        first_name: firstName,
        last_name: lastName,
        email,
        alias,
        role_id: roleId,
        ...(password ? { password } : {}),
      });
      showToast('Integrante actualizado');
    } else {
      await api.post('/api/users', {
        first_name: firstName,
        last_name: lastName,
        email,
        alias,
        role_id: roleId,
        password: password || 'Punto2026*',
      });
      showToast('Integrante creado');
    }
    setUserModal(false);
    await refresh();
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {can('newPerson') && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => openUserForm()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" /> Nuevo integrante
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Users className="w-4 h-4 text-orange-500" /> Integrantes ({data.users.length})
          </h3>
          <div className="space-y-2">
            {data.users.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={`${u.first_name} ${u.last_name}`} color={u.avatar_color} size="md" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {u.first_name} {u.last_name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {u.email} · {u.role_name}
                    </div>
                  </div>
                </div>
                {can('editPerson') && (
                  <button
                    type="button"
                    onClick={() => openUserForm(u)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-white dark:hover:bg-slate-800"
                  >
                    Editar
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-bold">Equipos ({data.teams.length})</h3>
          <div className="space-y-2">
            {data.teams.map((tm) => (
              <div key={tm.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-xs font-bold text-slate-900 dark:text-white">{tm.name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {tm.member_ids.length} integrantes · {tm.description}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal
        open={userModal}
        onClose={() => setUserModal(false)}
        title={editingUser ? 'Editar integrante' : 'Nuevo integrante'}
      >
        <form onSubmit={handleSaveUser} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Nombre</label>
              <input
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Apellido</label>
              <input
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Correo electrónico</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Cargo / Área</label>
              <input
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Rol</label>
              <select
                value={roleId}
                onChange={(e) => setRoleId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                {data.roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">
              {editingUser ? 'Nueva contraseña (opcional)' : 'Contraseña inicial'}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={editingUser ? 'Dejar vacío para mantener actual' : 'Por defecto: Punto2026*'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div className="flex justify-end pt-2">
            <button type="submit" className="px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold">
              Guardar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const RolesView: React.FC = () => {
  const { data, refresh, showToast } = useApp();
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RoleItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [perms, setPerms] = useState<string[]>([]);

  if (!data) return null;

  const openForm = (r?: RoleItem) => {
    setEditing(r || null);
    setName(r?.name || '');
    setDescription(r?.description || '');
    setPerms(r?.permissions || []);
    setOpen(true);
  };

  const togglePerm = (k: string) => {
    setPerms((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await api.put(`/api/roles/${editing.id}`, { name, description, permissions: perms });
      showToast('Rol actualizado');
    } else {
      await api.post('/api/roles', { name, description, permissions: perms });
      showToast('Rol creado');
    }
    setOpen(false);
    await refresh();
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {can('newRole') && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" /> Nuevo rol
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {data.roles.map((r) => (
          <div
            key={r.id}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <ShieldCheck className="w-4 h-4 text-orange-500" />
                {r.name}
              </div>
              <p className="text-xs text-slate-500 mt-1">{r.description}</p>
              <div className="text-[11px] font-semibold text-slate-400 mt-3">
                {r.is_admin ? 'Acceso completo (Administrador)' : `${r.permissions.length} permisos activos`}
              </div>
            </div>
            {!r.is_admin && can('editRole') && (
              <button
                type="button"
                onClick={() => openForm(r)}
                className="self-start px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Editar permisos
              </button>
            )}
          </div>
        ))}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Permisos: ${editing.name}` : 'Nuevo rol'}
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Nombre del rol</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Descripción</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {PERMISSION_MODULES.map((mod) => (
              <div
                key={mod.title}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2"
              >
                <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  {mod.title}
                </div>
                <div className="space-y-1">
                  {Object.entries(mod.actions).map(([k, label]) => (
                    <label key={k} className="flex items-center gap-2 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={perms.includes(k)}
                        onChange={() => togglePerm(k)}
                        className="rounded accent-orange-500"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button type="submit" className="px-5 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold">
              Guardar rol
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const NotificationsView: React.FC = () => {
  const { data, refresh } = useApp();
  if (!data) return null;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4 animate-fadeIn">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <Bell className="w-4 h-4 text-orange-500" /> Notificaciones
        </h3>
        <button
          type="button"
          onClick={async () => {
            await api.post('/api/notifications/read-all');
            await refresh();
          }}
          className="text-xs font-bold text-orange-500 hover:text-orange-600"
        >
          Marcar todo como leído
        </button>
      </div>
      <div className="space-y-2">
        {data.notifications.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">No tienes notificaciones pendientes.</p>
        ) : (
          data.notifications.map((n) => (
            <div
              key={n.id}
              className={`p-3 rounded-xl border text-xs ${
                n.is_read
                  ? 'border-slate-100 dark:border-slate-800 text-slate-500'
                  : 'border-orange-200 bg-orange-50/40 dark:bg-orange-950/20 text-slate-900 dark:text-white font-semibold'
              }`}
            >
              <div>{n.title}</div>
              {n.body && <div className="text-[11px] opacity-80 mt-0.5">{n.body}</div>}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const AuditView: React.FC = () => {
  const { data } = useApp();
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [userId, setUserId] = useState('');
  const [date, setDate] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (userId) params.set('userId', userId);
    if (date) params.set('date', date);
    if (q) params.set('q', q);
    api
      .get<{ items: AuditLogItem[]; total: number }>(`/api/audit?${params.toString()}`)
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
      })
      .catch(() => {});
  }, [page, userId, date, q]);

  if (!data) return null;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4 animate-fadeIn">
      <div className="flex flex-wrap items-center gap-3">
        <History className="w-4 h-4 text-orange-500" />
        <select
          value={userId}
          onChange={(e) => {
            setUserId(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
        >
          <option value="">Todas las personas</option>
          {data.users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.first_name} {u.last_name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
        />
        <input
          type="search"
          placeholder="Buscar movimiento..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs flex-1 min-w-[180px]"
        />
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {items.map((row) => (
          <div key={row.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
            <div>
              <span className="font-bold text-slate-900 dark:text-white">{row.user_name}</span>{' '}
              <span className="text-slate-600 dark:text-slate-300">{row.action}</span>
              {row.detail && <span className="text-slate-400"> · {row.detail}</span>}
            </div>
            <span className="text-[11px] text-slate-400 whitespace-nowrap">
              {String(row.created_at).replace('T', ' ').slice(0, 16)}
            </span>
          </div>
        ))}
      </div>

      <Pagination page={page} totalItems={total} pageSize={20} onPageChange={setPage} />
    </div>
  );
};

export const SettingsView: React.FC = () => {
  const { data, refresh, showToast } = useApp();
  const { user, updatePreferences } = useAuth();
  const [companyName, setCompanyName] = useState(data?.settings.company_name || '');
  const [testEmail, setTestEmail] = useState(user?.email || '');

  if (!data || !user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.put('/api/settings', { company_name: companyName });
    showToast('Configuración guardada');
    await refresh();
  };

  const handleTestEmail = async () => {
    try {
      const res = await api.post<{ message: string }>('/api/settings/test-email', { to: testEmail });
      showToast(res.message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error SMTP');
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-fadeIn">
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4"
      >
        <h3 className="text-sm font-bold flex items-center gap-2">
          <Settings className="w-4 h-4 text-orange-500" /> General y apariencia
        </h3>
        <div>
          <label className="block text-xs font-bold mb-1">Nombre de la empresa</label>
          <input
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Vista por defecto</label>
          <select
            value={user.view_preference}
            onChange={(e) => updatePreferences({ view_preference: e.target.value as any })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            <option value="board">Tablero</option>
            <option value="grid">Cuadros</option>
            <option value="list">Lista</option>
            <option value="table">Tabla</option>
          </select>
        </div>
        <button type="submit" className="px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold">
          Guardar cambios
        </button>
      </form>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <MailCheck className="w-4 h-4 text-emerald-500" /> Prueba de correo SMTP
        </h3>
        <p className="text-xs text-slate-500">
          Las claves SMTP se guardan únicamente en el servidor (.env) para mayor seguridad.
        </p>
        <div className="flex gap-2">
          <input
            type="email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <button
            type="button"
            onClick={handleTestEmail}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold"
          >
            Probar envío
          </button>
        </div>
      </div>
    </div>
  );
};
