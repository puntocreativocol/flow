import React, { useState, useEffect } from 'react';
import { Modal } from '../components/common/Modal';
import { useApp } from '../context/AppContext';
import { Space } from '../types';
import { api } from '../services/api';

interface SpaceModalProps {
  open: boolean;
  space: Space | null;
  onClose: () => void;
}

export const SpaceModal: React.FC<SpaceModalProps> = ({ open, space, onClose }) => {
  const { data, refresh, showToast } = useApp();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#ff632f');
  const [statusesText, setStatusesText] = useState('Por hacer, En curso, En revisión, Completado');
  const [memberIds, setMemberIds] = useState<number[]>([]);

  useEffect(() => {
    if (space) {
      setName(space.name);
      setColor(space.color);
      setStatusesText(space.statuses.join(', '));
      setMemberIds(space.member_ids);
    } else {
      setName('');
      setColor('#ff632f');
      setStatusesText('Por hacer, En curso, En revisión, Completado');
      setMemberIds(data?.users.map((u) => u.id) || []);
    }
  }, [space, open, data]);

  if (!data) return null;

  const toggleMember = (id: number) => {
    setMemberIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const statuses = statusesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      name: name.trim(),
      color,
      statuses: statuses.length ? statuses : ['Por hacer', 'En curso', 'Completado'],
      member_ids: memberIds,
    };
    if (space) {
      await api.put(`/api/spaces/${space.id}`, payload);
      showToast('Espacio actualizado');
    } else {
      await api.post('/api/spaces', payload);
      showToast('Espacio creado');
    }
    await refresh();
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={space ? 'Configurar espacio' : 'Nuevo espacio'}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-4 gap-3">
          <div className="col-span-3">
            <label className="block text-xs font-bold mb-1">Nombre del espacio</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Color</label>
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Estados (separados por coma)</label>
          <input
            value={statusesText}
            onChange={(e) => setStatusesText(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Integrantes con acceso</label>
          <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto p-2 rounded-xl border border-slate-200 dark:border-slate-700">
            {data.users.map((u) => (
              <label key={u.id} className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={memberIds.includes(u.id)}
                  onChange={() => toggleMember(u.id)}
                  className="accent-orange-500"
                />
                <span>
                  {u.first_name} {u.last_name}
                </span>
              </label>
            ))}
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <button type="submit" className="px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold">
            Guardar espacio
          </button>
        </div>
      </form>
    </Modal>
  );
};
