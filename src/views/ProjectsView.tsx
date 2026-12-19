import React, { useState } from 'react';
import { Folder, Plus, Layers, Edit2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/common/Modal';
import { Project } from '../types';
import { api } from '../services/api';

export const ProjectsView: React.FC<{ onOpenSpace: (spaceId: number) => void }> = ({
  onOpenSpace,
}) => {
  const { data, refresh, showToast } = useApp();
  const { can } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [title, setTitle] = useState('');
  const [folder, setFolder] = useState('General');
  const [spaceId, setSpaceId] = useState<number>(1);
  const [description, setDescription] = useState('');

  if (!data) return null;

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setFolder('General');
    setSpaceId(data.spaces[0]?.id || 1);
    setDescription('');
    setModalOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    setTitle(p.title);
    setFolder(p.folder);
    setSpaceId(p.space_id);
    setDescription(p.description || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await api.put(`/api/projects/${editing.id}`, { title, folder, space_id: spaceId, description });
      showToast('Proyecto actualizado');
    } else {
      await api.post('/api/projects', { title, folder, space_id: spaceId, description });
      showToast('Proyecto creado');
    }
    setModalOpen(false);
    await refresh();
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {can('newProject') && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Nuevo proyecto
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.spaces.map((sp) => {
          const spProjects = data.projects.filter((p) => p.space_id === sp.id);
          return (
            <div
              key={sp.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onOpenSpace(sp.id)}
                  className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white hover:text-orange-500"
                >
                  <Layers className="w-4 h-4" style={{ color: sp.color }} />
                  {sp.name}
                </button>
                <span className="text-[11px] text-slate-400">{spProjects.length} proyectos</span>
              </div>
              <div className="space-y-2">
                {spProjects.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3">Sin proyectos en este espacio.</p>
                ) : (
                  spProjects.map((p) => {
                    const count = data.tasks.filter((t) => t.project_id === p.id).length;
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            <Folder className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                            {p.title}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {p.folder} · {count} tareas
                          </div>
                        </div>
                        {can('editProject') && (
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white dark:hover:bg-slate-700"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar proyecto' : 'Nuevo proyecto'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">Nombre del proyecto</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Carpeta</label>
              <input
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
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
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Descripción</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold"
            >
              Guardar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
