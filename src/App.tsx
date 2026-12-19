import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider, useApp } from './context/AppContext';
import { LoginView } from './views/LoginView';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { DashboardView } from './views/DashboardView';
import { SpaceTasksView } from './views/SpaceTasksView';
import { ProjectsView } from './views/ProjectsView';
import { TemplatesView, AutomationsView, ReportsView } from './views/ProcessesViews';
import { TeamsView, RolesView, NotificationsView, AuditView, SettingsView } from './views/AdminViews';
import { TaskModal } from './views/TaskModal';
import { SpaceModal } from './views/SpaceModal';
import { NavPage, Space, TaskItem } from './types';

const PAGE_TITLES: Record<NavPage, string> = {
  home: 'Panel general',
  mine: 'Mis tareas',
  space: 'Espacio de trabajo',
  calendar: 'Calendario',
  gantt: 'Gantt',
  projects: 'Proyectos',
  templates: 'Plantillas',
  automations: 'Automatizaciones',
  teams: 'Equipos e integrantes',
  roles: 'Usuarios y roles',
  notifications: 'Notificaciones',
  reports: 'Panel e informes',
  audit: 'Auditoría',
  settings: 'Configuración',
};

const MainApp: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const { data, loading: dataLoading, error, refresh } = useApp();

  const [page, setPage] = useState<NavPage>('home');
  const [activeSpaceId, setActiveSpaceId] = useState<number | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [search, setSearch] = useState('');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [defaultStatusIdx, setDefaultStatusIdx] = useState(0);

  const [spaceModalOpen, setSpaceModalOpen] = useState(false);
  const [editingSpace, setEditingSpace] = useState<Space | null>(null);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Cargando sesión...
      </div>
    );
  }

  if (!user) return <LoginView />;

  if (dataLoading && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Cargando espacios de trabajo...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm font-semibold text-rose-600">{error}</p>
        <button
          type="button"
          onClick={refresh}
          className="px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (!data) return null;

  const activeSpace = data.spaces.find((s) => s.id === activeSpaceId) || data.spaces[0];
  const headerTitle =
    page === 'space' && activeSpace ? activeSpace.name : PAGE_TITLES[page] || 'Punto Creativo Flow';
  const unreadCount = data.notifications.filter((n) => !n.is_read).length;

  const handleNavigate = (nextPage: NavPage, spaceId: number | null = null) => {
    setPage(nextPage);
    setActiveSpaceId(spaceId);
  };

  const handleSearchChange = (v: string) => {
    setSearch(v);
    if (v && page !== 'space' && page !== 'mine') {
      setPage('mine');
      setActiveSpaceId(null);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        page={page}
        activeSpaceId={activeSpaceId}
        spaces={data.spaces}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={handleNavigate}
        onNewSpace={() => {
          setEditingSpace(null);
          setSpaceModalOpen(true);
        }}
        onEditSpace={(sp) => {
          setEditingSpace(sp);
          setSpaceModalOpen(true);
        }}
        companyName={data.settings.company_name || 'Punto Creativo'}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          title={headerTitle}
          search={search}
          onSearchChange={handleSearchChange}
          unreadNotifications={unreadCount}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenNotifications={() => handleNavigate('notifications', null)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {page === 'home' && (
            <DashboardView
              onNavigate={handleNavigate}
              onOpenTask={(t) => {
                setEditingTask(t);
                setTaskModalOpen(true);
              }}
            />
          )}

          {page === 'mine' && (
            <SpaceTasksView
              mode="mine"
              search={search}
              onNewTask={(idx = 0) => {
                setEditingTask(null);
                setDefaultStatusIdx(idx);
                setTaskModalOpen(true);
              }}
              onOpenTask={(t) => {
                setEditingTask(t);
                setTaskModalOpen(true);
              }}
            />
          )}

          {page === 'space' && activeSpace && (
            <SpaceTasksView
              mode="space"
              space={activeSpace}
              search={search}
              onNewTask={(idx = 0) => {
                setEditingTask(null);
                setDefaultStatusIdx(idx);
                setTaskModalOpen(true);
              }}
              onOpenTask={(t) => {
                setEditingTask(t);
                setTaskModalOpen(true);
              }}
            />
          )}

          {page === 'projects' && (
            <ProjectsView onOpenSpace={(sid) => handleNavigate('space', sid)} />
          )}
          {page === 'templates' && <TemplatesView />}
          {page === 'automations' && <AutomationsView />}
          {page === 'reports' && <ReportsView />}
          {page === 'teams' && <TeamsView />}
          {page === 'roles' && <RolesView />}
          {page === 'notifications' && <NotificationsView />}
          {page === 'audit' && <AuditView />}
          {page === 'settings' && <SettingsView />}
        </main>
      </div>

      <TaskModal
        open={taskModalOpen}
        task={editingTask}
        defaultSpaceId={activeSpace?.id || data.spaces[0]?.id || 1}
        defaultStatusIndex={defaultStatusIdx}
        onClose={() => setTaskModalOpen(false)}
      />

      <SpaceModal
        open={spaceModalOpen}
        space={editingSpace}
        onClose={() => setSpaceModalOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <MainApp />
      </AppProvider>
    </AuthProvider>
  );
}
