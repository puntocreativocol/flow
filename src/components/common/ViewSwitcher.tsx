import React from 'react';
import { Columns3, LayoutGrid, List, Table2 } from 'lucide-react';
import { ViewMode } from '../../types';

interface ViewSwitcherProps {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
  showBoard?: boolean;
}

export const ViewSwitcher: React.FC<ViewSwitcherProps> = ({
  value,
  onChange,
  showBoard = true,
}) => {
  const options: Array<{ id: ViewMode; label: string; icon: React.ReactNode }> = [
    ...(showBoard
      ? [{ id: 'board' as ViewMode, label: 'Tablero', icon: <Columns3 className="w-3.5 h-3.5" /> }]
      : []),
    { id: 'grid', label: 'Cuadros', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { id: 'list', label: 'Lista', icon: <List className="w-3.5 h-3.5" /> },
    { id: 'table', label: 'Tabla', icon: <Table2 className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              active
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {opt.icon}
            <span className="hidden sm:inline">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};
