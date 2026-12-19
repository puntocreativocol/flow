import React from 'react';
import {
  LayoutDashboard,
  CircleCheckBig,
  FolderTree,
  LayoutTemplate,
  Zap,
  Users,
  ShieldCheck,
  BarChart3,
  History,
  Settings,
  Plus,
  Settings2,
  Asterisk,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { NavPage, Space } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  page: NavPage;
  activeSpaceId: number | null;
  spaces: Space[];
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onNavigate: (page: NavPage, spaceId?: number | null) => void;
  onNewSpace: () => void;
  onEditSpace: (space: Space) => void;
  companyName: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  page,
  activeSpaceId,
  spaces,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onNavigate,
  onNewSpace,
  onEditSpace,
  companyName,
}) => {
  const { can } = useAuth();

  const navItem = (
    id: NavPage,
    label: string,
    icon: React.ReactNode,
    perm?: string,
  ) => {
    if (perm && !can(perm)) return null;
    const isActive = page === id && activeSpaceId === null;
    return (
      <button
        key={id}
        type="button"
        onClick={() => {
          onNavigate(id, null);
          onCloseMobile();
        }}
        title={collapsed ? label : undefined}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
          isActive
            ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/25'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
        }`}
      >
        <span className="shrink-0">{icon}</span>
        {!collapsed && <span className="truncate">{label}</span>}
      </button>
    );
  };

  const content = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 select-none">
      {/* Brand */}
      <div className="flex items-center justify-between px-3.5 py-3.5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-rose-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <Asterisk className="w-4 h-4" />
          </div>
          {!collapsed && (
            <div className="truncate">
              <div className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
                Punto <span className="text-orange-500">Creativo</span>
              </div>
              <div className="text-[10px] font-semibold text-slate-400 mt-0.5">FLOW</div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          title={collapsed ? 'Ampliar menú' : 'Contraer menú'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        <div className="space-y-1">
          {navItem('home', 'Panel general', <LayoutDashboard className="w-4 h-4" />)}
          {navItem('mine', 'Mis tareas', <CircleCheckBig className="w-4 h-4" />, 'mine')}
          {navItem('projects', 'Proyectos', <FolderTree className="w-4 h-4" />, 'projects')}
        </div>

        {/* Spaces */}
        <div>
          <div className="flex items-center justify-between px-2.5 mb-1.5">
            {!collapsed && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Espacios
              </span>
            )}
            {can('newSpace') && (
              <button
                type="button"
                onClick={onNewSpace}
                title="Nuevo espacio"
                className="p-1 rounded-lg text-slate-400 hover:text-orange-500 hover:bg-orange-50 dark:hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="space-y-1">
            {spaces.map((s) => {
              const isActive =
                activeSpaceId === s.id && ['space', 'calendar', 'gantt'].includes(page);
              return (
                <div key={s.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('space', s.id);
                      onCloseMobile();
                    }}
                    title={collapsed ? s.name : undefined}
                    className={`flex-1 flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all min-w-0 ${
                      isActive
                        ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    {!collapsed && <span className="truncate">{s.name}</span>}
                  </button>
                  {!collapsed && can('spaces') && (
                    <button
                      type="button"
                      onClick={() => onEditSpace(s)}
                      title="Configurar espacio"
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-opacity"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Procesos */}
        {(can('templates') || can('auto') || can('reports')) && (
          <div className="space-y-1">
            {!collapsed && (
              <div className="px-2.5 mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Procesos
              </div>
            )}
            {navItem('templates', 'Plantillas', <LayoutTemplate className="w-4 h-4" />, 'templates')}
            {navItem('automations', 'Automatizaciones', <Zap className="w-4 h-4" />, 'auto')}
            {navItem('reports', 'Informes', <BarChart3 className="w-4 h-4" />, 'reports')}
          </div>
        )}

        {/* Equipo y Admin */}
        {(can('teams') || can('roles') || can('audit') || can('settings')) && (
          <div className="space-y-1">
            {!collapsed && (
              <div className="px-2.5 mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Administración
              </div>
            )}
            {navItem('teams', 'Equipos', <Users className="w-4 h-4" />, 'teams')}
            {navItem('roles', 'Usuarios y roles', <ShieldCheck className="w-4 h-4" />, 'roles')}
            {navItem('audit', 'Auditoría', <History className="w-4 h-4" />, 'audit')}
            {navItem('settings', 'Configuración', <Settings className="w-4 h-4" />, 'settings')}
          </div>
        )}
      </div>

      {/* Footer */}
      {!collapsed && (
        <div className="px-3.5 py-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 truncate">
          {companyName}
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[70px]' : 'w-60'
        }`}
      >
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onCloseMobile} />
          <div className="relative w-64 max-w-[80vw] h-full z-10">{content}</div>
        </div>
      )}
    </>
  );
};
