import React from 'react';
import { Bell, LogOut, Menu, Moon, Search, Sun } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Avatar } from '../common/Avatar';
import { NavPage } from '../../types';

interface HeaderProps {
  title: string;
  search: string;
  onSearchChange: (v: string) => void;
  unreadNotifications: number;
  onOpenMobileMenu: () => void;
  onOpenNotifications: () => void;
  onNavigate?: (page: NavPage) => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  search,
  onSearchChange,
  unreadNotifications,
  onOpenMobileMenu,
  onOpenNotifications,
}) => {
  const { user, logout, updatePreferences, can } = useAuth();
  if (!user) return null;

  const fullName = `${user.first_name} ${user.last_name}`.trim();

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3.5 sm:px-6 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Abrir menú"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
            {title}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative hidden sm:block w-56 md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar tareas..."
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-orange-400 focus:bg-white dark:focus:bg-slate-900 outline-none transition-all"
            />
          </div>

          {can('theme') && (
            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  theme_preference: user.theme_preference === 'dark' ? 'light' : 'dark',
                })
              }
              title="Cambiar tema"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {user.theme_preference === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          )}

          {can('inbox') && (
            <button
              type="button"
              onClick={onOpenNotifications}
              title="Notificaciones"
              className="relative p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-orange-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifications}
                </span>
              )}
            </button>
          )}

          <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
            <Avatar name={fullName} color={user.avatar_color} size="sm" />
            <div className="hidden md:block leading-tight">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{fullName}</div>
              <div className="text-[10px] text-slate-400">{user.role_name}</div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Cerrar sesión"
              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
