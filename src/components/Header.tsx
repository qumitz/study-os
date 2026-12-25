import React, { useState, useRef, useEffect } from 'react';
import { Search, Sun, Moon, Sparkles, Bell, User as UserIcon, LogOut, RefreshCw, Shield, GraduationCap, Users, X, Menu } from 'lucide-react';
import { Subject, User, UserRole } from '../types';
import { isSuperAdminEmail } from '../lib/supabase';

interface HeaderProps {
  subjects:Subject[]; onPick:(s:Subject)=>void;
  isDarkMode: boolean;
  setIsDarkMode: (val: boolean) => void;
  currentUser: User;
  onOpenAuth: () => void;
  onSwitchRole: (role: UserRole) => void;
  onLogout: () => void;
  searchQuery?: string;
  setSearchQuery?: (q: string) => void;
  isSuperAdmin?: boolean;
  onOpenMobileMenu?: () => void;
  mobileTitle?: string;
  mobileSubtitle?: string;
}

export const Header: React.FC<HeaderProps> = ({
  isDarkMode,
  setIsDarkMode,
  currentUser,
  onOpenAuth,
  onSwitchRole,
  onLogout,
  subjects,onPick,searchQuery = '',
  setSearchQuery,
  isSuperAdmin = false,
  onOpenMobileMenu,
  mobileTitle,
  mobileSubtitle
}) => {
  const query=searchQuery.trim().toLowerCase()
  const matches=query?subjects.filter(s=>[s.title,s.shortTitle,...s.topics.map(t=>t.title)].some(v=>v?.toLowerCase().includes(query))):[]
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault()
        if(matchMedia('(min-width:768px)').matches)document.getElementById('course-search')?.focus()
        else setMobileSearchOpen(true)
      }
      if(e.key==='Escape'){setSearchQuery?.('');setMobileSearchOpen(false);setProfileOpen(false)}
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[setSearchQuery])
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const isAdmin = isSuperAdmin || currentUser.role === 'admin' || isSuperAdminEmail(currentUser.email, currentUser.name);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'teacher':
        return { label: 'Преподаватель', bg: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' };
      case 'admin':
        return { label: 'Администратор', bg: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' };
      default:
        return { label: 'Студент', bg: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' };
    }
  };

  const badge = getRoleBadge(currentUser.role);

  return (
    <header className="sticky top-0 z-30 flex flex-col bg-canvas/95 dark:bg-canvas/95 backdrop-blur-md border-b border-rule pt-[env(safe-area-inset-top,0px)] transition-colors duration-200">
      <div className="flex items-center justify-between px-2.5 sm:px-4 lg:px-8 py-2 sm:py-3.5 min-h-[54px]">
        {/* Mobile Telegram-style Top Bar (Hamburger + Screen Title) */}
        <div className="flex md:hidden items-center gap-2 min-w-0 flex-1 pr-2">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Открыть меню навигации"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-ink hover:bg-gray-100 dark:hover:bg-raised active:bg-gray-200 dark:active:bg-[#232833] transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}
          <div className="min-w-0 flex flex-col">
            <span className="font-bold text-[15px] text-ink truncate leading-tight">
              {mobileTitle || 'Study OS'}
            </span>
            <span className="text-[11px] text-muted truncate leading-tight">
              {mobileSubtitle ||
                (currentUser.role === 'admin'
                  ? 'Весь сайт • Все учреждения'
                  : currentUser.role === 'teacher'
                  ? 'Преподаватель • Все группы'
                  : `Группа ${currentUser.group || '37В'}`)}
            </span>
          </div>
        </div>

        {/* Search Input (Desktop) */}
        <div className="hidden md:flex items-center relative w-72 lg:w-96">
          <Search className="w-4 h-4 text-muted absolute left-3 pointer-events-none" />
          <input
            type="text" id="course-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery && setSearchQuery(e.target.value)}
            placeholder="Предмет или тема" aria-label="Поиск предмета"
            className="w-full pl-9 pr-12 py-2 text-xs lg:text-sm rounded-xl bg-raised dark:bg-panel border border-rule text-ink placeholder-muted focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent transition-all"
          />
          <kbd className="hidden sm:inline-block absolute right-3 text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
            Ctrl K
          </kbd>
        </div>

        {/* Right controls: Mobile search toggle, Theme toggle, Notifications, Profile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-3">
          {/* Mobile search toggle button */}
          <button
            type="button"
            onClick={() => {setSearchQuery?.("");setMobileSearchOpen(!mobileSearchOpen)}}
            title="Поиск"
            aria-label="Поиск по материалам"
            className="md:hidden p-2 rounded-xl text-muted hover:bg-raised dark:hover:bg-raised transition-all cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Color Theme toggle: Light / Dark */}
          <button
            type="button"
            onClick={() => setIsDarkMode(!isDarkMode)}
            title={isDarkMode ? 'Включить светлую тему' : 'Включить тёмную тему'}
            className="p-2 rounded-xl text-muted hover:bg-raised dark:hover:bg-raised hover:text-ink dark:hover:text-ink border border-transparent hover:border-rule dark:hover:border-rule transition-all cursor-pointer"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-muted" />}
          </button>

          {/* Quick Role Switcher (Visible only for Administrator) */}
          {isAdmin && (
            <>
              <div className="hidden sm:flex items-center gap-1 p-0.5 rounded-xl bg-gray-100 dark:bg-panel border border-gray-200 dark:border-gray-800 text-xs">
                <button
                  type="button"
                  onClick={() => onSwitchRole('student')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    currentUser.role === 'student'
                      ? 'bg-white dark:bg-raised text-blue-600 dark:text-blue-400 shadow-xs'
                      : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
                  }`}
                  title="Переключиться в режим Студента"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Студент</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchRole('teacher')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    currentUser.role === 'teacher'
                      ? 'bg-white dark:bg-raised text-blue-600 dark:text-blue-400 shadow-xs'
                      : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
                  }`}
                  title="Переключиться в режим Преподавателя"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Преподаватель</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchRole('admin')}
                  className={`px-2 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                    currentUser.role === 'admin'
                      ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shadow-xs border border-rose-200 dark:border-rose-900/60'
                      : 'text-rose-500 hover:text-rose-700'
                  }`}
                  title="Режим Администратора"
                >
                  <Shield className="w-3 h-3 text-rose-500" />
                  <span>Админ</span>
                </button>
              </div>
              <div className="h-6 w-px bg-gray-200 dark:bg-gray-800 mx-1 hidden sm:block"></div>
            </>
          )}

          {/* Profile with Interactive Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              aria-label="Меню профиля" aria-expanded={profileOpen} onClick={() => setProfileOpen(!profileOpen)}
              className="flex items-center gap-2 p-1 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
            >
              <div className={`w-8 h-8 rounded-full text-white font-semibold text-xs flex items-center justify-center shadow-xs overflow-hidden shrink-0 bg-action`}>
                {currentUser.avatar ? (
                  <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
                ) : (
                  currentUser.name ? currentUser.name.split(' ').map(n => n[0]).join('').slice(0, 2) : 'СТ'
                )}
              </div>
              <div className="hidden sm:flex flex-col text-left">
                <span className="text-xs font-semibold text-ink leading-tight">
                  {currentUser.name || 'Студент'}
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${badge.bg}`}>
                    {badge.label}
                  </span>
                  <span className="text-[10px] text-gray-500 font-medium">
                    {currentUser.role === 'admin'
                      ? 'Весь сайт'
                      : currentUser.role === 'teacher'
                      ? 'Все группы'
                      : `Гр. ${currentUser.group || 'Не выбрана'}`}
                  </span>
                </div>
              </div>
            </button>

            {/* Profile Popover Menu */}
            {profileOpen && (
              <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-24px)] rounded-2xl bg-white dark:bg-panel border border-gray-200 dark:border-gray-800 shadow-xl p-3 space-y-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-raised border border-gray-100 dark:border-gray-800/80">
                  <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                    {currentUser.name}
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                    {currentUser.email || 'Авторизован через Study OS'}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badge.bg}`}>
                      {badge.label}
                    </span>
                    <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                      {currentUser.role === 'admin'
                        ? 'Доступ: Весь сайт (все учреждения)'
                        : currentUser.role === 'teacher'
                        ? 'Доступ: Все группы'
                        : `Группа: ${currentUser.group || 'Не выбрана'}`}
                    </span>
                  </div>
                </div>

              {/* Role switcher (Only for Administrator) */}
              {isAdmin && (
                <div className="space-y-1.5 pt-1 border-t border-gray-100 dark:border-gray-800">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[10px] uppercase font-bold text-gray-500 dark:text-gray-400 flex items-center gap-1">
                      <Shield className="w-3 h-3 text-blue-500" />
                      Режим роли:
                    </span>
                    <span className="text-[10px] font-semibold text-gray-400">
                      {currentUser.role === 'admin' ? 'Администратор' : currentUser.role === 'teacher' ? 'Преподаватель' : 'Студент'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['student', 'teacher', 'admin'] as UserRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          onSwitchRole(r);
                          setProfileOpen(false);
                        }}
                        className={`py-1 px-1.5 text-[10px] rounded-lg font-semibold transition-colors cursor-pointer ${
                          currentUser.role === r
                            ? r === 'admin'
                              ? 'bg-rose-600 text-white shadow-xs'
                              : 'bg-action text-white shadow-xs'
                            : r === 'admin'
                            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                        }`}
                      >
                        {r === 'student' ? 'Студент' : r === 'teacher' ? 'Преподаватель' : 'Админ'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Guest banner / permanent account link */}
              {(!currentUser.email || currentUser.id.startsWith('usr-guest-')) && (
                <div className="pt-1">
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      onOpenAuth();
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/60 hover:bg-blue-100 dark:hover:bg-blue-900/80 transition-colors cursor-pointer shadow-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Войти / Сохранить прогресс</span>
                  </button>
                </div>
              )}

              <div className="border-t border-gray-100 dark:border-gray-800 pt-1 space-y-1">
                {/* Logout button */}
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Выйти из аккаунта</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>

      {/* Mobile Search Input Drawer (when toggled) */}
      {mobileSearchOpen && (
        <div className="md:hidden px-3 pb-3 pt-1 border-t border-gray-100 dark:border-gray-800 animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-muted absolute left-3 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery && setSearchQuery(e.target.value)}
              placeholder="Поиск предмета по названию или теме" aria-label="Поиск предмета"
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-gray-50 dark:bg-panel border border-rule text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-accent/40 font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Очистить поиск" onClick={() => setSearchQuery && setSearchQuery('')}
                className="absolute right-2.5 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
      {query && <div className="course-results">
        {!matches.length && <p>Подходящих предметов нет</p>}
        {matches.map(s=><button key={s.id} onClick={()=>{setSearchQuery?.('');setMobileSearchOpen(false);onPick(s)}}>{s.title}</button>)}
        <button onClick={()=>setSearchQuery?.('')}>Закрыть</button>
      </div>}
    </header>
  );
};
