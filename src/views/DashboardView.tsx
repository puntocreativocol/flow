import React from 'react';
import { Layers, Timer, Eye, CircleCheckBig, ArrowRight, Calendar } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { NavPage, TaskItem } from '../types';
import { Avatar } from '../components/common/Avatar';

interface DashboardViewProps {
  onNavigate: (page: NavPage, spaceId?: number | null) => void;
  onOpenTask: (task: TaskItem) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate, onOpenTask }) => {
  const { data } = useApp();
  const { user } = useAuth();
  if (!data || !user) return null;

  const mainTasks = data.tasks.filter((t) => !t.parent_task_id);
  const completedCount = mainTasks.filter((t) => t.status_index === 3).length;
  const inProgressCount = mainTasks.filter((t) => t.status_index === 1).length;
  const reviewCount = mainTasks.filter((t) => t.status_index === 2).length;

  const upcoming = mainTasks
    .filter((t) => t.status_index !== 3)
    .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'))
    .slice(0, 6);

  const kpis = [
    { label: 'Total tareas', value: mainTasks.length, icon: <Layers className="w-4 h-4 text-slate-500" />, bar: 'bg-slate-500' },
    { label: 'En curso', value: inProgressCount, icon: <Timer className="w-4 h-4 text-blue-500" />, bar: 'bg-blue-500' },
    { label: 'En revisión', value: reviewCount, icon: <Eye className="w-4 h-4 text-amber-500" />, bar: 'bg-amber-500' },
    { label: 'Completadas', value: completedCount, icon: <CircleCheckBig className="w-4 h-4 text-emerald-500" />, bar: 'bg-emerald-500' },
  ];

  const getUser = (id: number | null) => data.users.find((u) => u.id === id);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {kpis.map((k) => {
          const pct = mainTasks.length ? Math.round((k.value * 100) / mainTasks.length) : 0;
          return (
            <div
              key={k.label}
              className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>{k.label}</span>
                {k.icon}
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
                {k.value}
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-3 overflow-hidden">
                <div className={`h-full rounded-full ${k.bar}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Two columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Próximas entregas */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-orange-500" />
              Próximas entregas
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('mine', null)}
              className="text-xs font-bold text-orange-500 hover:text-orange-600 inline-flex items-center gap-1"
            >
              Ver mis tareas <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2">
            {upcoming.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No hay tareas pendientes.</p>
            ) : (
              upcoming.map((t) => {
                const space = data.spaces.find((s) => s.id === t.space_id);
                const assignee = getUser(t.assignee_id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onOpenTask(t)}
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-left transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {t.title}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2">
                        <span>{space?.name}</span>
                        <span>·</span>
                        <span>{t.due_date || 'Sin fecha'}</span>
                        <span>·</span>
                        <span className="font-semibold text-slate-600 dark:text-slate-300">{t.priority}</span>
                      </div>
                    </div>
                    {assignee && (
                      <Avatar
                        name={`${assignee.first_name} ${assignee.last_name}`}
                        color={assignee.avatar_color}
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Espacios */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Avance por espacio
          </h3>
          <div className="space-y-4">
            {data.spaces.map((s) => {
              const sTasks = mainTasks.filter((t) => t.space_id === s.id);
              const sDone = sTasks.filter((t) => t.status_index === 3).length;
              const pct = sTasks.length ? Math.round((sDone * 100) / sTasks.length) : 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onNavigate('space', s.id)}
                  className="w-full text-left group"
                >
                  <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span className="flex items-center gap-2 text-slate-700 dark:text-slate-200 group-hover:text-orange-500 transition-colors">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                      {s.name}
                    </span>
                    <span className="text-slate-500">
                      {sDone}/{sTasks.length} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: s.color }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
