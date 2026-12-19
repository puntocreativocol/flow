import React, { useState } from 'react';
import { Plus, Trash2, Zap, BarChart3, LayoutTemplate } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/common/Modal';
import { api } from '../services/api';

export const TemplatesView: React.FC = () => {
  const { data, refresh, showToast } = useApp();
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Diseño');
  const [priority, setPriority] = useState('Media');
  const [description, setDescription] = useState('');

  if (!data) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/api/templates', { title, category, priority, description, subtasks: [] });
    setOpen(false);
    setTitle('');
    setDescription('');
    showToast('Plantilla creada');
    await refresh();
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {can('newTemplate') && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" /> Nueva plantilla
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.templates.map((tpl) => (
          <div
            key={tpl.id}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-500">
                  <LayoutTemplate className="w-4 h-4" /> {tpl.category}
                </span>
                <span className="text-[11px] font-semibold text-slate-400">{tpl.priority}</span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-2">{tpl.title}</h3>
              <p className="text-xs text-slate-500 mt-1">{tpl.description || 'Sin descripción'}</p>
            </div>
            {can('delTemplate') && (
              <button
                type="button"
                onClick={async () => {
                  await api.delete(`/api/templates/${tpl.id}`);
                  showToast('Plantilla eliminada');
                  await refresh();
                }}
                className="self-end text-xs font-semibold text-rose-500 hover:text-rose-600 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Eliminar
              </button>
            )}
          </div>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Nueva plantilla">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">Nombre</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Categoría</label>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Prioridad</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option>Alta</option>
                <option>Media</option>
                <option>Baja</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Descripción</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold">
              Guardar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const AutomationsView: React.FC = () => {
  const { data, refresh, showToast } = useApp();
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [spaceId, setSpaceId] = useState(1);
  const [triggerStatus, setTriggerStatus] = useState('En revisión');
  const [targetPriority, setTargetPriority] = useState('Alta');

  if (!data) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/api/automations', {
      title,
      space_id: spaceId,
      trigger_status: triggerStatus,
      target_priority: targetPriority,
    });
    setOpen(false);
    setTitle('');
    showToast('Regla creada');
    await refresh();
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {can('newRule') && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setSpaceId(data.spaces[0]?.id || 1);
              setOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" /> Nueva regla
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.automations.map((rule) => {
          const sp = data.spaces.find((s) => s.id === rule.space_id);
          return (
            <div
              key={rule.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-500">
                  <Zap className="w-4 h-4" /> {sp?.name || 'Espacio'}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    rule.is_enabled
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {rule.is_enabled ? 'Activa' : 'Pausada'}
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{rule.title}</h3>
              <p className="text-xs text-slate-500">
                Cuando pase a <strong>{rule.trigger_status}</strong> → asignar prioridad{' '}
                <strong>{rule.target_priority}</strong>
              </p>
              {can('toggleRule') && (
                <button
                  type="button"
                  onClick={async () => {
                    await api.put(`/api/automations/${rule.id}`, { is_enabled: !rule.is_enabled });
                    await refresh();
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {rule.is_enabled ? 'Desactivar' : 'Activar'}
                </button>
              )}
            </div>
          );
        })}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Nueva regla automática">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">Nombre de la regla</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Espacio</label>
            <select
              value={spaceId}
              onChange={(e) => setSpaceId(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              {data.spaces.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Al pasar a estado</label>
              <input
                value={triggerStatus}
                onChange={(e) => setTriggerStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Asignar prioridad</label>
              <select
                value={targetPriority}
                onChange={(e) => setTargetPriority(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option>Alta</option>
                <option>Media</option>
                <option>Baja</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold">
              Guardar regla
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const ReportsView: React.FC = () => {
  const { data } = useApp();
  if (!data) return null;

  const mainTasks = data.tasks.filter((t) => !t.parent_task_id);
  const statuses = ['Por hacer', 'En curso', 'En revisión', 'Completado'];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-orange-500" /> Por estado
        </h3>
        {statuses.map((st, idx) => {
          const count = mainTasks.filter((t) => t.status_index === idx).length;
          const pct = mainTasks.length ? Math.round((count * 100) / mainTasks.length) : 0;
          return (
            <div key={st}>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>{st}</span>
                <span>
                  {count} / {mainTasks.length}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-orange-500 rounded-full" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-blue-500" /> Completadas por persona
        </h3>
        {data.users.map((u) => {
          const uTasks = mainTasks.filter((t) => t.assignee_id === u.id);
          const done = uTasks.filter((t) => t.status_index === 3).length;
          const pct = uTasks.length ? Math.round((done * 100) / uTasks.length) : 0;
          return (
            <div key={u.id}>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>
                  {u.first_name} {u.last_name}
                </span>
                <span>
                  {done} / {uTasks.length}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-emerald-500" /> Completadas por espacio
        </h3>
        {data.spaces.map((sp) => {
          const sTasks = mainTasks.filter((t) => t.space_id === sp.id);
          const done = sTasks.filter((t) => t.status_index === 3).length;
          const pct = sTasks.length ? Math.round((done * 100) / sTasks.length) : 0;
          return (
            <div key={sp.id}>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>{sp.name}</span>
                <span>
                  {done} / {sTasks.length}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
