import React, { useState, useMemo } from 'react';
import {
  Plus,
  Flag,
  Clock,
  CalendarDays,
  ChartGantt,
  Columns3,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Paperclip,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { Space, TaskItem, ViewMode } from '../types';
import { ViewSwitcher } from '../components/common/ViewSwitcher';
import { Pagination } from '../components/common/Pagination';
import { Avatar } from '../components/common/Avatar';
import { TaskPoster } from '../components/common/TaskPoster';
import { api } from '../services/api';

interface SpaceTasksViewProps {
  mode: 'space' | 'mine';
  space?: Space;
  search: string;
  onNewTask: (statusIndex?: number) => void;
  onOpenTask: (task: TaskItem) => void;
}

const PRIORITY_COLORS: Record<string, string> = {
  Alta: 'text-rose-600 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800',
  Media: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800',
  Baja: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800',
};

const STATUS_DOTS = ['bg-slate-400', 'bg-blue-500', 'bg-amber-500', 'bg-emerald-500'];

export const SpaceTasksView: React.FC<SpaceTasksViewProps> = ({
  mode,
  space,
  search,
  onNewTask,
  onOpenTask,
}) => {
  const { data, refresh, showToast } = useApp();
  const { user, can, updatePreferences } = useAuth();
  const [subTab, setSubTab] = useState<'tasks' | 'calendar' | 'gantt'>('tasks');
  const [filterPerson, setFilterPerson] = useState<string>('');
  const [filterPriority, setFilterPriority] = useState<string>('');
  const [page, setPage] = useState(1);
  const [weekOffset, setWeekOffset] = useState(0);
  const [dragTaskId, setDragTaskId] = useState<number | null>(null);

  const viewMode: ViewMode =
    mode === 'mine' && user?.view_preference === 'board'
      ? 'list'
      : user?.view_preference || 'board';

  const handleViewChange = (next: ViewMode) => {
    setPage(1);
    updatePreferences({ view_preference: next });
  };

  const filteredTasks = useMemo(() => {
    if (!data || !user) return [];
    const q = search.trim().toLowerCase();
    return data.tasks.filter((t) => {
      if (t.parent_task_id) return false;
      if (mode === 'space' && space && t.space_id !== space.id) return false;
      if (mode === 'mine' && t.assignee_id !== user.id) return false;
      if (filterPerson && String(t.assignee_id) !== filterPerson) return false;
      if (filterPriority && t.priority !== filterPriority) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, user, mode, space, filterPerson, filterPriority, search]);

  if (!data || !user) return null;

  const pageSize = viewMode === 'table' ? 12 : 9;
  const paginatedTasks = filteredTasks.slice((page - 1) * pageSize, page * pageSize);

  const getAssignee = (id: number | null) => data.users.find((u) => u.id === id);
  const getSpace = (id: number) => data.spaces.find((s) => s.id === id);
  const getSubtaskCount = (taskId: number) =>
    data.tasks.filter((t) => t.parent_task_id === taskId).length;
  const getCommentCount = (taskId: number) =>
    data.comments.filter((c) => c.task_id === taskId).length;
  const getAttachCount = (taskId: number) =>
    data.attachments.filter((a) => a.task_id === taskId).length;

  const moveTaskStatus = async (taskId: number, statusIndex: number) => {
    if (!can('status')) return;
    try {
      await api.put(`/api/tasks/${taskId}`, { status_index: statusIndex });
      await refresh();
      showToast('Estado actualizado');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo mover la tarea');
    }
  };

  // Weekly dates for Calendar & Gantt
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    const mondayOffset = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - mondayOffset + weekOffset + i);
    return d.toISOString().slice(0, 10);
  });

  const renderCard = (t: TaskItem, compact = false) => {
    const sp = getSpace(t.space_id);
    const assignee = getAssignee(t.assignee_id);
    const subCount = getSubtaskCount(t.id);
    const comCount = getCommentCount(t.id);
    const attCount = getAttachCount(t.id);
    const statusLabel = sp?.statuses[t.status_index] || 'Por hacer';

    return (
      <article
        key={t.id}
        draggable={mode === 'space' && can('status')}
        onDragStart={() => setDragTaskId(t.id)}
        onDragEnd={() => setDragTaskId(null)}
        onClick={() => onOpenTask(t)}
        className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-orange-300 dark:hover:border-orange-700 transition-all cursor-pointer group"
      >
        {!compact && t.poster_id > 0 && <TaskPoster posterId={t.poster_id} />}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {t.category}
          </span>
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg border ${
              PRIORITY_COLORS[t.priority] || PRIORITY_COLORS.Media
            }`}
          >
            <Flag className="w-2.5 h-2.5" />
            {t.priority}
          </span>
        </div>

        <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors leading-snug">
          {t.title}
        </h4>

        {t.labels.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {t.labels.map((lb) => (
              <span
                key={lb}
                className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400"
              >
                {lb}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
          <div className="flex items-center gap-2.5">
            {t.due_date && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {t.due_date}
              </span>
            )}
            {subCount > 0 && <span>{subCount} sub</span>}
            {comCount > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <MessageSquare className="w-3 h-3" />
                {comCount}
              </span>
            )}
            {attCount > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <Paperclip className="w-3 h-3" />
                {attCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {compact && (
              <span className="text-[10px] font-semibold text-slate-400">{statusLabel}</span>
            )}
            {assignee && (
              <Avatar
                name={`${assignee.first_name} ${assignee.last_name}`}
                color={assignee.avatar_color}
              />
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {mode === 'space' && (
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setSubTab('tasks')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                  subTab === 'tasks'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" /> Tareas
              </button>
              {can('calendar') && (
                <button
                  type="button"
                  onClick={() => setSubTab('calendar')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                    subTab === 'calendar'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5" /> Calendario
                </button>
              )}
              {can('gantt') && (
                <button
                  type="button"
                  onClick={() => setSubTab('gantt')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                    subTab === 'gantt'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  <ChartGantt className="w-3.5 h-3.5" /> Gantt
                </button>
              )}
            </div>
          )}

          <select
            value={filterPerson}
            onChange={(e) => {
              setFilterPerson(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-orange-400 outline-none"
          >
            <option value="">Todo el equipo</option>
            {data.users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.first_name} {u.last_name}
              </option>
            ))}
          </select>

          <select
            value={filterPriority}
            onChange={(e) => {
              setFilterPriority(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-orange-400 outline-none"
          >
            <option value="">Todas las prioridades</option>
            <option value="Alta">Alta</option>
            <option value="Media">Media</option>
            <option value="Baja">Baja</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {subTab === 'tasks' && (
            <ViewSwitcher
              value={viewMode}
              onChange={handleViewChange}
              showBoard={mode === 'space'}
            />
          )}
          {can('create') && (
            <button
              type="button"
              onClick={() => onNewTask(0)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-sm shadow-orange-500/20"
            >
              <Plus className="w-4 h-4" /> Nueva tarea
            </button>
          )}
        </div>
      </div>

      {/* Calendar View */}
      {subTab === 'calendar' && mode === 'space' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 7)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              <ChevronLeft className="w-4 h-4" /> Anterior
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
            >
              Semana actual
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 7)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Siguiente <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
            {weekDays.map((d) => {
              const dayTasks = filteredTasks.filter((t) => t.due_date === d);
              const isToday = d === new Date().toISOString().slice(0, 10);
              return (
                <div
                  key={d}
                  className={`rounded-xl p-3 border min-h-[150px] ${
                    isToday
                      ? 'border-orange-400 bg-orange-50/30 dark:bg-orange-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 capitalize">
                    {new Date(d + 'T12:00').toLocaleDateString('es', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}
                  </div>
                  <div className="space-y-1.5">
                    {dayTasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onOpenTask(t)}
                        className="w-full text-left p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold hover:border-orange-400 truncate"
                      >
                        {t.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Gantt View */}
      {subTab === 'gantt' && mode === 'space' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="text-left py-2 pr-4 font-bold">Tarea</th>
                {weekDays.map((d) => (
                  <th key={d} className="text-center py-2 px-2 font-semibold whitespace-nowrap">
                    {d.slice(5)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredTasks.map((t) => (
                <tr key={t.id} className="border-b border-slate-100 dark:border-slate-800/60">
                  <td className="py-2.5 pr-4 font-semibold text-slate-800 dark:text-slate-200">
                    <button type="button" onClick={() => onOpenTask(t)} className="hover:text-orange-500 text-left">
                      {t.title}
                    </button>
                  </td>
                  {weekDays.map((d) => (
                    <td key={d} className="py-2 px-1 text-center">
                      {t.due_date === d && (
                        <span
                          className="inline-block w-full h-5 rounded-md bg-orange-500/90 text-white text-[10px] leading-5 font-bold cursor-pointer"
                          onClick={() => onOpenTask(t)}
                        >
                          Entrega
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tasks Content */}
      {subTab === 'tasks' && (
        <>
          {viewMode === 'board' && mode === 'space' && space && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {space.statuses.map((st, idx) => {
                const colTasks = filteredTasks.filter((t) => t.status_index === idx);
                return (
                  <div
                    key={st}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragTaskId !== null) moveTaskStatus(dragTaskId, idx);
                    }}
                    className="bg-slate-100/80 dark:bg-slate-900/60 rounded-2xl p-3 border border-slate-200/70 dark:border-slate-800 flex flex-col gap-3 min-h-[240px]"
                  >
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${STATUS_DOTS[idx % STATUS_DOTS.length]}`} />
                        <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                          {st}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 text-slate-500">
                          {colTasks.length}
                        </span>
                      </div>
                      {can('create') && (
                        <button
                          type="button"
                          onClick={() => onNewTask(idx)}
                          className="p-1 rounded-lg text-slate-400 hover:text-orange-500 hover:bg-white dark:hover:bg-slate-800"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="space-y-2.5">
                      {colTasks.map((t) => renderCard(t))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {viewMode === 'grid' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {paginatedTasks.map((t) => renderCard(t))}
              </div>
              <Pagination page={page} totalItems={filteredTasks.length} pageSize={pageSize} onPageChange={setPage} />
            </>
          )}

          {viewMode === 'list' && (
            <div className="space-y-2.5">
              {paginatedTasks.map((t) => renderCard(t, true))}
              <Pagination page={page} totalItems={filteredTasks.length} pageSize={pageSize} onPageChange={setPage} />
            </div>
          )}

          {viewMode === 'table' && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500">
                    <tr>
                      <th className="text-left px-4 py-3 font-bold">Tarea</th>
                      <th className="text-left px-4 py-3 font-bold">Estado</th>
                      <th className="text-left px-4 py-3 font-bold">Prioridad</th>
                      <th className="text-left px-4 py-3 font-bold">Categoría</th>
                      <th className="text-left px-4 py-3 font-bold">Entrega</th>
                      <th className="text-left px-4 py-3 font-bold">Responsable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paginatedTasks.map((t) => {
                      const sp = getSpace(t.space_id);
                      const assignee = getAssignee(t.assignee_id);
                      return (
                        <tr
                          key={t.id}
                          onClick={() => onOpenTask(t)}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                        >
                          <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{t.title}</td>
                          <td className="px-4 py-3">{sp?.statuses[t.status_index] || 'Por hacer'}</td>
                          <td className="px-4 py-3">{t.priority}</td>
                          <td className="px-4 py-3">{t.category}</td>
                          <td className="px-4 py-3">{t.due_date || '—'}</td>
                          <td className="px-4 py-3">
                            {assignee ? `${assignee.first_name} ${assignee.last_name}` : 'Sin asignar'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 pb-4">
                <Pagination page={page} totalItems={filteredTasks.length} pageSize={pageSize} onPageChange={setPage} />
              </div>
            </div>
          )}

          {filteredTasks.length === 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
              No hay tareas para mostrar con los filtros actuales.
            </div>
          )}
        </>
      )}
    </div>
  );
};
