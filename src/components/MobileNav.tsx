import React from 'react';
import { Home, Layers, Calendar, User as UserIcon, Shield, Users, FileText } from 'lucide-react';
import { NavTab } from './Sidebar';
import { User } from '../types';
import { isSuperAdminEmail } from '../lib/supabase';

interface MobileNavProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  currentUser?: User;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  activeTab,
  setActiveTab,
  currentUser
}) => {
  const isAdmin = currentUser?.role === 'admin' || isSuperAdminEmail(currentUser?.email, currentUser?.name);
  const isAdminMode = currentUser?.role === 'admin';
  const isTeacher = currentUser?.role === 'teacher';

  const tabs: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = isAdminMode
    ? [
        { id: 'admin', label: 'Сайт', icon: Shield },
        { id: 'teacher', label: 'Журнал', icon: Users },
        { id: 'subjects', label: 'Темы', icon: Layers },
        { id: 'schedule', label: 'Пары', icon: Calendar },
        { id: 'settings', label: 'Профиль', icon: UserIcon },
      ]
    : isTeacher
    ? [
        { id: 'teacher', label: 'Журнал', icon: Users },
        ...(isAdmin ? [{ id: 'admin' as NavTab, label: 'Сайт', icon: Shield }] : []),
        { id: 'subjects', label: 'Предметы', icon: Layers },
        { id: 'schedule', label: 'Пары', icon: Calendar },
        { id: 'settings', label: 'Профиль', icon: UserIcon },
      ]
    : [
        { id: 'dashboard', label: 'Главная', icon: Home },
        { id: 'subjects', label: 'Предметы', icon: Layers },
        { id: 'labs', label: 'Практикум', icon: FileText },
        { id: 'schedule', label: 'Пары', icon: Calendar },
        { id: 'settings', label: 'Профиль', icon: UserIcon },
      ];

  return (
    <nav 
      aria-label="Мобильная навигация"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#121418]/95 backdrop-blur-md border-t border-[#E5E7EB] dark:border-[#262A32] px-1.5 pt-1 pb-[calc(0.35rem+env(safe-area-inset-bottom,0px))] flex items-center justify-around transition-colors"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 flex flex-col items-center justify-center min-h-[48px] py-1 px-1 rounded-xl transition-colors cursor-pointer active:opacity-75 ${
              isActive
                ? 'text-[#2563EB] dark:text-[#60A5FA]'
                : 'text-[#6B7280] dark:text-[#8E95A2] hover:text-[#111827] dark:hover:text-gray-200'
            }`}
          >
            <div className={`px-3 py-1 rounded-full transition-colors ${isActive ? 'bg-blue-50 dark:bg-blue-950/60' : ''}`}>
              <Icon className="w-[18px] h-[18px] shrink-0" />
            </div>
            <span className={`text-[10px] leading-tight mt-0.5 tracking-tight truncate max-w-[64px] text-center ${isActive ? 'font-semibold' : 'font-medium'}`}>
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
