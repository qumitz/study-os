import React, { useEffect } from 'react';
import {
  X,
  Home,
  Shield,
  Users,
  Layers,
  FileText,
  Calendar,
  CheckSquare,
  Settings,
  Sun,
  Moon,
  LogOut,
  Building2,
  GraduationCap,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { NavTab } from './Sidebar';
import { User, UserRole } from '../types';
import { isSuperAdminEmail } from '../lib/supabase';
import { getInstitutionById } from '../lib/groupRegistry';

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  currentUser: User;
  isDarkMode: boolean;
  setIsDarkMode: (val: boolean) => void;
  onSwitchRole: (role: UserRole) => void;
  onOpenAuth: () => void;
  onOpenInstitutionSwitcher?: () => void;
  onLogout: () => void;
}

export const MobileDrawer: React.FC<MobileDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  setActiveTab,
  currentUser,
  isDarkMode,
  setIsDarkMode,
  onSwitchRole,
  onOpenAuth,
  onOpenInstitutionSwitcher,
  onLogout
}) => {
  const isAdmin = currentUser?.role === 'admin' || isSuperAdminEmail(currentUser?.email, currentUser?.name);
  const isAdminMode = currentUser?.role === 'admin';
  const inst = getInstitutionById(currentUser?.institutionId);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: string }[] = isAdminMode
    ? [
        { id: 'admin', label: 'Управление сайтом', icon: Shield, badge: 'Весь сайт' },
        { id: 'teacher', label: 'Журнал групп', icon: Users },
        { id: 'dashboard', label: 'Обзор сайта', icon: Home },
        { id: 'subjects', label: 'Предметы', icon: Layers },
        { id: 'labs', label: 'Практикум', icon: FileText },
        { id: 'schedule', label: 'Расписание', icon: Calendar },
        { id: 'tests', label: 'Тесты и ОКР', icon: CheckSquare },
        { id: 'settings', label: 'Настройки', icon: Settings },
      ]
    : [
        { id: 'dashboard', label: 'Главная', icon: Home },
        ...(currentUser?.role === 'teacher' ? [{ id: 'teacher' as NavTab, label: 'Журнал групп', icon: Users }] : []),
        ...(isAdmin ? [{ id: 'admin' as NavTab, label: 'Управление сайтом', icon: Shield }] : []),
        { id: 'subjects', label: 'Предметы', icon: Layers },
        { id: 'labs', label: 'Практикум', icon: FileText },
        { id: 'schedule', label: 'Расписание', icon: Calendar },
        { id: 'tests', label: 'Тесты и ОКР', icon: CheckSquare },
        { id: 'settings', label: 'Настройки', icon: Settings },
      ];

  const handleSelectNav = (tab: NavTab) => {
    setActiveTab(tab);
    onClose();
  };

  return (
    <div
      className="md:hidden fixed inset-0 z-50 flex animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Навигационное меню"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      {/* Telegram-style Side Drawer */}
      <aside className="relative z-10 w-[82vw] max-w-[320px] h-[100dvh] bg-[#FFFFFF] dark:bg-[#121418] border-r border-[#E5E7EB] dark:border-[#262A32] shadow-2xl flex flex-col justify-between overflow-y-auto animate-in slide-in-from-left duration-200">
        <div>
          {/* Drawer Profile Header (Telegram style) */}
          <div className="p-4 pt-[calc(1rem+env(safe-area-inset-top,0px))] bg-[#F9FAFB] dark:bg-[#15181E] border-b border-[#E5E7EB] dark:border-[#262A32] space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-12 h-12 rounded-full text-white font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden ${
                  currentUser.role === 'teacher'
                    ? 'bg-indigo-600'
                    : currentUser.role === 'admin'
                    ? 'bg-rose-600'
                    : 'bg-[#2563EB]'
                }`}>
                  {currentUser.avatar ? (
                    <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
                  ) : (
                    currentUser.name ? currentUser.name.split(' ').map(n => n[0]).join('').slice(0, 2) : 'СТ'
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#111827] dark:text-[#F3F3EF] truncate">
                    {currentUser.name || 'Студент'}
                  </p>
                  <p className="text-[11px] text-[#6B7280] dark:text-[#8E95A2] truncate">
                    {isAdminMode
                      ? 'Администратор • Весь сайт'
                      : currentUser.role === 'teacher'
                      ? `Преподаватель • ${inst.shortName || inst.name}`
                      : `Группа ${currentUser.group || '—'} • ${inst.shortName || inst.name}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsDarkMode(!isDarkMode)}
                  aria-label={isDarkMode ? 'Включить светлую тему' : 'Включить тёмную тему'}
                  className="p-2 rounded-full text-[#4B5563] dark:text-[#9CA3AF] hover:bg-gray-200/70 dark:hover:bg-[#1E232B] transition-colors cursor-pointer"
                >
                  {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Закрыть меню"
                  className="p-2 rounded-full text-[#4B5563] dark:text-[#9CA3AF] hover:bg-gray-200/70 dark:hover:bg-[#1E232B] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Role Switcher inside Drawer for Admins */}
            {isAdmin && (
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-gray-200/70 dark:bg-[#1D2129] text-[11px] font-semibold">
                {(['student', 'teacher', 'admin'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      onSwitchRole(r);
                      onClose();
                    }}
                    className={`py-1.5 px-1.5 rounded-lg transition-all cursor-pointer truncate ${
                      currentUser.role === r
                        ? r === 'admin'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'bg-white dark:bg-[#262B35] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                        : 'text-[#6B7280] dark:text-[#9CA3AF]'
                    }`}
                  >
                    {r === 'student' ? 'Студент' : r === 'teacher' ? 'Препод.' : 'Админ'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Telegram-style Grouped Navigation Rows */}
          <nav className="py-2 divide-y divide-gray-100 dark:divide-[#1D2129]" aria-label="Разделы сайта">
            <div className="py-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center justify-between px-4 min-h-[48px] text-left transition-colors cursor-pointer active:bg-gray-100 dark:active:bg-[#1E232B] ${
                      isActive
                        ? 'bg-blue-50/80 dark:bg-blue-950/30 text-[#2563EB] dark:text-[#60A5FA]'
                        : 'text-[#111827] dark:text-[#F3F3EF] hover:bg-gray-50 dark:hover:bg-[#181B21]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-[#6B7280] dark:text-[#9CA3AF]'}`} />
                      <span className={`text-sm truncate ${isActive ? 'font-semibold' : 'font-medium'}`}>
                        {item.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.badge && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
                          {item.badge}
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 text-gray-300 dark:text-gray-600" />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Quick Context Actions */}
            <div className="py-1">
              {onOpenInstitutionSwitcher && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInstitutionSwitcher();
                  }}
                  className="w-full flex items-center gap-3.5 px-4 min-h-[48px] text-left text-sm font-medium text-[#111827] dark:text-[#F3F3EF] hover:bg-gray-50 dark:hover:bg-[#181B21] active:bg-gray-100 dark:active:bg-[#1E232B] transition-colors cursor-pointer"
                >
                  <Building2 className="w-5 h-5 text-[#6B7280] dark:text-[#9CA3AF] shrink-0" />
                  <span className="truncate">Сменить учреждение / группу</span>
                </button>
              )}

              {(!currentUser.email || currentUser.id.startsWith('usr-guest-')) && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="w-full flex items-center gap-3.5 px-4 min-h-[48px] text-left text-sm font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:bg-blue-50/60 dark:hover:bg-blue-950/30 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-5 h-5 shrink-0" />
                  <span>Войти / Сохранить прогресс</span>
                </button>
              )}
            </div>
          </nav>
        </div>

        {/* Bottom Footer */}
        <div className="p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] border-t border-[#E5E7EB] dark:border-[#262A32] bg-[#F9FAFB] dark:bg-[#15181E] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 text-[11px] text-[#6B7280] dark:text-[#8E95A2]">
            <GraduationCap className="w-4 h-4 text-[#2563EB] shrink-0" />
            <span className="truncate">Study OS • Mobile</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span>Выйти</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
