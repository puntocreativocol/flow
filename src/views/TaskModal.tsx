import React, { useState, useEffect } from 'react';
import { Trash2, Plus, Send, Paperclip, Download, CheckCircle2, Circle } from 'lucide-react';
import { Modal } from '../components/common/Modal';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { TaskItem } from '../types';
import { api } from '../services/api';
import { Avatar } from '../components/common/Avatar';

interface TaskModalProps {
  open: boolean;
  task: TaskItem | null;
  defaultSpaceId: number;
  defaultStatusIndex?: number;
  onClose: () => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  open,
  task,
  defaultSpaceId,
  defaultStatusIndex = 0,
  onClose,
}) => {
  const { data, refresh, showToast } = useApp();
  const { can } = useAuth();

  const [spaceId, setSpaceId] = useState(defaultSpaceId);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [statusIndex, setStatusIndex] = useState(defaultStatusIndex);
  const [priority, setPriority] = useState('Media');
  const [category, setCategory] = useState('Diseño');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('17:00');
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [projectId, setProjectId] = useState<string>('');
  const [posterId, setPosterId] = useState(0);
  const [saving, setSaving] = useState(false);

  const [newSubtask, setNewSubtask] = useState('');
  const [newComment, setNewComment] = useState('');

  useEffect(() => {
    if (task) {
      setSpaceId(task.space_id);
      setTitle(task.title);
      setDescription(task.description || '');
      setStatusIndex(task.status_index);
      setPriority(task.priority);
      setCategory(task.category);
      setDueDate(task.due_date || '');
      setDueTime(task.due_time || '17:00');
      setAssigneeId(task.assignee_id ? String(task.assignee_id) : '');
      setProjectId(task.project_id ? String(task.project_id) : '');
      setPosterId(task.poster_id || 0);
    } else {
      setSpaceId(defaultSpaceId);
      setTitle('');
      setDescription('');
      setStatusIndex(defaultStatusIndex);
      setPriority('Media');
      setCategory('Diseño');
      setDueDate(new Date().toISOString().slice(0, 10));
      setDueTime('17:00');
      setAssigneeId('');
      setProjectId('');
      setPosterId(0);
    }
  }, [task, defaultSpaceId, defaultStatusIndex, open]);

  if (!data) return null;

  const space = data.spaces.find((s) => s.id === spaceId) || data.spaces[0];
  const subtasks = task ? data.tasks.filter((t) => t.parent_task_id === task.id) : [];
  const comments = task ? data.comments.filter((c) => c.task_id === task.id) : [];
  const attachments = task ? data.attachments.filter((a) => a.task_id === task.id) : [];

  const handleApplyTemplate = (tplId: string) => {
    const tpl = data.templates.find((x) => String(x.id) === tplId);
    if (!tpl) return;
    setTitle(tpl.title);
    setDescription(tpl.description);
    setCategory(tpl.category);
    setPriority(tpl.priority);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        space_id: spaceId,
        project_id: projectId ? Number(projectId) : null,
        title: title.trim(),
        description,
        status_index: statusIndex,
        priority,
        category,
        due_date: dueDate || null,
        due_time: dueTime,
        assignee_id: assigneeId ? Number(assigneeId) : null,
        poster_id: posterId,
      };
      if (task) {
        await api.put(`/api/tasks/${task.id}`, payload);
        showToast('Tarea actualizada');
      } else {
        await api.post('/api/tasks', payload);
        showToast('Tarea creada');
      }
      await refresh();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    await api.delete(`/api/tasks/${task.id}`);
    showToast('Tarea eliminada');
    await refresh();
    onClose();
  };

  const handleAddSubtask = async () => {
    if (!task || !newSubtask.trim()) return;
    await api.post('/api/tasks', {
      space_id: task.space_id,
      parent_task_id: task.id,
      title: newSubtask.trim(),
      status_index: 0,
      priority: 'Media',
      category: task.category,
    });
    setNewSubtask('');
    await refresh();
  };

  const handleToggleSubtask = async (sub: TaskItem) => {
    await api.put(`/api/tasks/${sub.id}`, { status_index: sub.status_index === 3 ? 0 : 3 });
    await refresh();
  };

  const handleAddComment = async () => {
    if (!task || !newComment.trim()) return;
    await api.post(`/api/tasks/${task.id}/comments`, { body: newComment.trim() });
    setNewComment('');
    await refresh();
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!task || !e.target.files?.[0]) return;
    const fd = new FormData();
    fd.append('file', e.target.files[0]);
    await api.upload(`/api/tasks/${task.id}/attachments`, fd);
    showToast('Archivo subido');
    await refresh();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Detalle de tarea' : 'Nueva tarea'}
      subtitle={space?.name}
      size="xl"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {!task && can('useTemplate') && data.templates.length > 0 && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Usar plantilla rápida (opcional)
            </label>
            <select
              onChange={(e) => handleApplyTemplate(e.target.value)}
              defaultValue=""
              className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <option value="">Seleccionar plantilla...</option>
              {data.templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.title}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold mb-1">Título</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:border-orange-500"
              placeholder="Ej: Diseño de campaña..."
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Estado</label>
            <select
              value={statusIndex}
              onChange={(e) => setStatusIndex(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
            >
              {(space?.statuses || []).map((st, idx) => (
                <option key={st} value={idx}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Prioridad</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
            >
              {(space?.priorities || ['Alta', 'Media', 'Baja']).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Categoría</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
            >
              {(space?.categories || ['Diseño', 'Contenido', 'Web']).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Responsable</label>
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
            >
              <option value="">Sin asignar</option>
              {data.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.first_name} {u.last_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Fecha de entrega</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Proyecto</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
            >
              <option value="">Ninguno</option>
              {data.projects
                .filter((p) => p.space_id === spaceId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold mb-1">Descripción / Notas</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:border-orange-500"
              placeholder="Detalles de la tarea..."
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          {task && can('remove') ? (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              <Trash2 className="w-4 h-4" /> Eliminar
            </button>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-sm"
          >
            {saving ? 'Guardando...' : 'Guardar tarea'}
          </button>
        </div>
      </form>

      {task && (
        <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Subtareas y Archivos */}
          <div className="space-y-5">
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                Subtareas ({subtasks.length})
              </h4>
              <div className="space-y-1.5 mb-2">
                {subtasks.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleSubtask(sub)}
                      className="flex items-center gap-2 text-left font-semibold"
                    >
                      {sub.status_index === 3 ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-400" />
                      )}
                      <span className={sub.status_index === 3 ? 'line-through text-slate-400' : ''}>
                        {sub.title}
                      </span>
                    </button>
                  </div>
                ))}
              </div>
              {can('addChild') && (
                <div className="flex gap-1.5">
                  <input
                    value={newSubtask}
                    onChange={(e) => setNewSubtask(e.target.value)}
                    placeholder="Nueva subtarea..."
                    className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddSubtask}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Archivos ({attachments.length})
                </h4>
                {can('files') && (
                  <label className="inline-flex items-center gap-1 text-xs font-bold text-orange-500 cursor-pointer hover:text-orange-600">
                    <Paperclip className="w-3.5 h-3.5" /> Subir archivo
                    <input type="file" className="hidden" onChange={handleUploadFile} />
                  </label>
                )}
              </div>
              <div className="space-y-1.5">
                {attachments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs"
                  >
                    <span className="truncate font-medium">{a.original_name}</span>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`/api/attachments/${a.id}/download`}
                        className="p-1 text-slate-500 hover:text-slate-900"
                        title="Descargar"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Comentarios */}
          <div className="flex flex-col">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">
              Conversación ({comments.length})
            </h4>
            <div className="flex-1 space-y-2.5 max-h-56 overflow-y-auto mb-3 pr-1">
              {comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2.5 text-xs">
                  <Avatar name={c.author_name || 'Usuario'} color={c.avatar_color} />
                  <div className="flex-1 bg-slate-50 dark:bg-slate-800/70 rounded-xl p-2.5">
                    <div className="font-bold text-slate-800 dark:text-slate-200">
                      {c.author_name}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5 whitespace-pre-wrap">
                      {c.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            {can('comment') && (
              <div className="flex gap-1.5">
                <input
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Escribe un comentario..."
                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddComment}
                  className="px-3 py-1.5 rounded-xl bg-orange-500 text-white text-xs font-bold"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};
