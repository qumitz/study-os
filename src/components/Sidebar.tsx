import {BookOpen} from 'lucide-react'
import React from 'react';
import { 
  Home, 
  Layers, 
  Calendar, 
  CheckSquare, 
  Settings,
  Users,
  GraduationCap,
  Shield,
  FileText
} from 'lucide-react';
import { User } from '../types';
import { isSuperAdminEmail } from '../lib/supabase';
import { getInstitutionById } from '../lib/groupRegistry';

export type NavTab = 'dashboard' | 'subjects' | 'schedule' | 'tasks' | 'tests' | 'labs' | 'achievements' | 'settings' | 'teacher' | 'admin';

interface SidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  currentUser?: User;
  groupName?: string;
  course?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  currentUser,
  groupName = '37В',
  course = 3
}) => {
  const isAdmin = currentUser?.role === 'admin' || isSuperAdminEmail(currentUser?.email, currentUser?.name);
  const isAdminMode = currentUser?.role === 'admin';

  const navItems = isAdminMode
    ? [
        { id: 'admin' as NavTab, label: 'Управление сайтом', icon: Shield },
        { id: 'teacher' as NavTab, label: 'Журнал групп', icon: Users },
        { id: 'dashboard' as NavTab, label: 'Обзор сайта', icon: Home },
        { id: 'subjects' as NavTab, label: 'Предметы', icon: Layers },
        { id: 'labs' as NavTab, label: 'Практикум', icon: FileText },
        { id: 'schedule' as NavTab, label: 'Расписание', icon: Calendar },
        { id: 'tests' as NavTab, label: 'Тесты и ОКР', icon: CheckSquare },
        { id: 'settings' as NavTab, label: 'Настройки', icon: Settings },
      ]
    : [
        { id: 'dashboard' as NavTab, label: 'Главная', icon: Home },
        ...(currentUser?.role === 'teacher' ? [{ id: 'teacher' as NavTab, label: 'Журнал групп', icon: Users }] : []),
        ...(isAdmin ? [{ id: 'admin' as NavTab, label: 'Управление сайтом', icon: Shield }] : []),
        { id: 'subjects' as NavTab, label: 'Предметы', icon: Layers },
        { id: 'labs' as NavTab, label: 'Практикум', icon: FileText },
        { id: 'schedule' as NavTab, label: 'Расписание', icon: Calendar },
        { id: 'tests' as NavTab, label: 'Тесты и ОКР', icon: CheckSquare },
        { id: 'settings' as NavTab, label: 'Настройки', icon: Settings },
      ];

  return (
    <aside className="rail hidden md:flex flex-col w-60 lg:w-64 shrink-0 border-r border-rule bg-canvas h-screen sticky top-0 p-4 justify-between transition-colors duration-200">
      <div className="flex flex-col gap-6">
        <button className="wordmark" onClick={() => setActiveTab(isAdminMode ? 'admin' : 'dashboard')}><BookOpen/>Study OS</button>
        {/* Navigation list */}
        <nav className="flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id} aria-current={isActive?'page':undefined}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 text-left ${
                  isActive
                    ? 'bg-blue-50 dark:bg-blue-950/40 text-accent font-semibold'
                    : 'text-muted hover:bg-gray-100/70 dark:hover:bg-raised hover:text-ink dark:hover:text-ink'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-accent' : 'text-muted'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom User/Group Widget */}
      <div className="p-3.5 rounded-2xl bg-raised dark:bg-panel border border-rule flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
          currentUser?.role === 'teacher'
            ? 'bg-blue-50 border-blue-100 text-blue-600 dark:bg-blue-950/60 dark:border-blue-900/40 dark:text-blue-400'
            : currentUser?.role === 'admin'
            ? 'bg-rose-50 border-rose-100 text-rose-600 dark:bg-rose-950/60 dark:border-rose-900/40 dark:text-rose-400'
            : 'bg-blue-50 border-blue-100 text-accent dark:bg-blue-950/60 dark:border-blue-900/40 dark:text-accent'
        }`}>
          {currentUser?.role === 'teacher' ? <Users className="w-5 h-5" /> : currentUser?.role === 'admin' ? <Shield className="w-5 h-5" /> : <GraduationCap className="w-5 h-5" />}
        </div>
        <div className="flex flex-col overflow-hidden">
          <span className="text-xs text-muted leading-tight">
            {currentUser?.role === 'teacher' ? 'Преподаватель' : currentUser?.role === 'admin' ? 'Администратор' : `${course} курс`}
          </span>
          <span className="text-sm font-semibold text-ink leading-tight truncate">
            {currentUser?.name || `3 курс`}
          </span>
          <span className="text-[11px] font-medium text-accent truncate mt-0.5">
            {isAdminMode
              ? 'Весь сайт • Все учреждения'
              : currentUser?.role === 'teacher'
              ? 'Все группы'
              : `Группа: ${groupName || 'Не выбрана'}`}
          </span>
        </div>
      </div>
    </aside>
  );
};
