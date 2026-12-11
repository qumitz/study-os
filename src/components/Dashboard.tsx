import React from 'react';
import { 
  BookOpen, 
  ClipboardList, 
  Calendar, 
  ChevronRight, 
  Layers, 
  ArrowRight,
  TrendingUp,
  Clock,
  ShieldCheck,
  Cpu,
  Wrench,
  Network,
  Radio,
  Smartphone,
  Compass,
  Server,
  GraduationCap
} from 'lucide-react';
import { Subject, StudentProgress, User } from '../types';
import { getInstitutionById } from '../lib/groupRegistry';

interface DashboardProps {
  subjects?: Subject[];
  securitySubject?: Subject;
  progress?: StudentProgress;
  allProgress?: Record<string, StudentProgress>;
  currentUser?: User;
  onSelectSubject?: (subject: Subject) => void;
  onOpenSubject?: () => void;
  onOpenSchedule: () => void;
  onOpenTests: () => void;
  onOpenAdminPanel?: () => void;
}

const getSubjectMeta = (subjectId: string) => {
  switch (subjectId) {
    case 'secbasics':
    case 'security':
      return {
        icon: ShieldCheck,
        badgeBg: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
        iconBg: 'bg-blue-100 dark:bg-blue-950 text-[#2563EB] dark:text-[#60A5FA]',
        tag: 'ИБ и защита'
      };
    case 'pms':
    case 'microprocessor':
      return {
        icon: Cpu,
        badgeBg: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
        iconBg: 'bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400',
        tag: 'Микроконтроллеры'
      };
    case 'tesvt':
    case 'maintenance':
      return {
        icon: Wrench,
        badgeBg: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
        iconBg: 'bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400',
        tag: 'ТО и Ремонт'
      };
    case 'network':
    case 'stoi':
      return {
        icon: Network,
        badgeBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
        iconBg: 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400',
        tag: 'Сети и маршрутизация'
      };
    case 'pspi':
    case 'transmission':
      return {
        icon: Radio,
        badgeBg: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300',
        iconBg: 'bg-cyan-100 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400',
        tag: 'Телекоммуникации'
      };
    case 'mobile':
    case 'rmp':
      return {
        icon: Smartphone,
        badgeBg: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
        iconBg: 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400',
        tag: 'Android & Kotlin'
      };
    case 'cad':
    case 'sapr':
      return {
        icon: Compass,
        badgeBg: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
        iconBg: 'bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400',
        tag: 'САПР и схемотехника'
      };
    case 'tsi':
      return {
        icon: Server,
        badgeBg: 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300',
        iconBg: 'bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400',
        tag: 'Аппаратные средства'
      };
    default:
      return {
        icon: BookOpen,
        badgeBg: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
        iconBg: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400',
        tag: 'Дисциплина'
      };
  }
};

export const Dashboard: React.FC<DashboardProps> = ({
  subjects,
  securitySubject,
  progress,
  allProgress = {},
  currentUser,
  onSelectSubject,
  onOpenSubject,
  onOpenSchedule,
  onOpenTests,
  onOpenAdminPanel
}) => {
  const isAdminMode = currentUser?.role === 'admin';
  const getFirstName = (fullName?: string) => {
    if (!fullName) return 'Студент';
    const cleaned = fullName.trim();
    if (cleaned.includes('Гость')) {
      return 'Гость';
    }
    const parts = cleaned.split(/\s+/);
    // In Russian names: "Фамилия Имя Отчество" -> parts[1] is given name "Денис"
    if (parts.length >= 2 && !parts[1].startsWith('(')) {
      return parts[1];
    }
    return parts[0];
  };

  const subjectList: Subject[] = subjects && subjects.length > 0 
    ? subjects 
    : (securitySubject ? [securitySubject] : []);

  const primarySubject = subjectList[0] || securitySubject;

  // Compute aggregate metrics across all subjects
  let totalTopics = 0;
  let completedTopics = 0;
  let totalPracticals = 0;

  subjectList.forEach((s) => {
    totalTopics += s.topics.length;
    totalPracticals += s.practicalWorks.length;
    const subjProgress = allProgress[s.id] || (s.id === securitySubject?.id ? progress : undefined);
    if (subjProgress) {
      s.topics.forEach((t) => {
        if (subjProgress.topicStatuses[t.id] === 'completed') {
          completedTopics++;
        }
      });
    }
  });

  const progressPercent = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const handleCardClick = (subj: Subject) => {
    if (onSelectSubject) {
      onSelectSubject(subj);
    } else if (onOpenSubject) {
      onOpenSubject();
    }
  };

  return (
    <div className="flex flex-col gap-6 sm:gap-8 p-3.5 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full animate-in fade-in duration-200">
      {/* Site-Wide Admin Mode Callout (prevents feeling stuck inside a single student group) */}
      {isAdminMode && onOpenAdminPanel && (
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                Режим администратора платформы
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-[#8E95A2] mt-0.5">
                Добавляйте новые учреждения, группы, пароли доступа, предметы и расписание для всего сайта — без привязки к одной группе.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAdminPanel}
            className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors shrink-0"
          >
            <span>Открыть управление сайтом</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Welcome Banner */}
      <div className="flex flex-col gap-1">
        <h1 className="text-xl sm:text-3xl font-bold text-[#111827] dark:text-[#F3F3EF] tracking-tight">
          Привет, {getFirstName(currentUser?.name)}! 👋
        </h1>
        <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#8E95A2]">
          {isAdminMode
            ? 'Администратор платформы Study OS • Глобальный обзор всех учреждений и дисциплин'
            : `Учебная группа ${currentUser?.group || primarySubject?.group || '37В'} • ${currentUser?.institutionName || getInstitutionById(currentUser?.institutionId).name}`}
        </p>
      </div>

      {/* 4 KPI Metrics Grid (2x2 on Mobile, 4 columns on Desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* KPI 1: Общий прогресс */}
        <div className="p-3.5 sm:p-5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col justify-between space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] truncate">
              Общий прогресс
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl sm:text-3xl font-extrabold text-[#111827] dark:text-[#F3F3EF]">
              {progressPercent}%
            </div>
            <div className="w-full h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 mt-2 sm:mt-3 overflow-hidden">
              <div 
                className="h-full bg-[#2563EB] rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* KPI 2: Завершено тем */}
        <div className="p-3.5 sm:p-5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col justify-between space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] truncate">
              Завершено тем
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl sm:text-3xl font-extrabold text-[#111827] dark:text-[#F3F3EF]">
              {completedTopics} <span className="text-xs sm:text-sm font-normal text-gray-400">/ {totalTopics}</span>
            </div>
            <span className="inline-block mt-1 sm:mt-2 text-[10px] sm:text-[11px] font-medium text-emerald-600 dark:text-emerald-400 truncate max-w-full">
              {totalTopics - completedTopics > 0 ? `Осталось ${totalTopics - completedTopics}` : 'Все темы!'}
            </span>
          </div>
        </div>

        {/* KPI 3: Практические работы */}
        <div className="p-3.5 sm:p-5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col justify-between space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] truncate">
              Практикум
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              <ClipboardList className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl sm:text-3xl font-extrabold text-[#111827] dark:text-[#F3F3EF]">
              {totalPracticals} <span className="text-xs sm:text-sm font-normal text-gray-400">работ</span>
            </div>
            <span className="inline-block mt-1 sm:mt-2 text-[10px] sm:text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF] truncate max-w-full">
              По КТП колледжа
            </span>
          </div>
        </div>

        {/* KPI 4: Ближайший дедлайн */}
        <div className="p-3.5 sm:p-5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col justify-between space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] truncate">
              Дедлайн
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-base sm:text-2xl font-bold text-[#111827] dark:text-[#F3F3EF] truncate">
              Завтра, 10:00
            </div>
            <span className="inline-block mt-1 text-[10px] sm:text-[11px] font-medium text-amber-600 dark:text-amber-400 truncate max-w-full">
              Основы ИБ • Тест 1.1
            </span>
          </div>
        </div>
      </div>

      {/* Subjects Section */}
      <div className="space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-[#111827] dark:text-[#F3F3EF]">
              Предметы группы {primarySubject?.group || '37В'}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-[#60A5FA] border border-blue-200 dark:border-blue-900/40">
              {subjectList.length} дисциплин
            </span>
          </div>
          {primarySubject && (
            <button 
              onClick={() => handleCardClick(primarySubject)}
              className="flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline self-start sm:self-auto cursor-pointer"
            >
              <span>Интерактивная карта</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Mobile Telegram-style Chat-List Subjects (< md) */}
        <div className="block md:hidden rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] divide-y divide-gray-100 dark:divide-[#262A32] overflow-hidden">
          {subjectList.map((subj) => {
            const meta = getSubjectMeta(subj.id);
            const Icon = meta.icon;
            const subjProgress = allProgress[subj.id] || (subj.id === securitySubject?.id ? progress : undefined);
            const subjTotalTopics = subj.topics.length;
            const subjCompletedTopics = subjProgress
              ? subj.topics.filter(t => subjProgress.topicStatuses[t.id] === 'completed').length
              : 0;
            const subjPercent = subjTotalTopics > 0
              ? Math.round((subjCompletedTopics / subjTotalTopics) * 100)
              : 0;

            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => handleCardClick(subj)}
                className="w-full text-left px-3.5 py-3 flex items-center gap-3 active:bg-gray-100 dark:active:bg-[#1E232B] hover:bg-gray-50 dark:hover:bg-[#181B21] transition-colors cursor-pointer"
              >
                <div className={`w-11 h-11 rounded-full ${meta.iconBg} flex items-center justify-center shrink-0`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#111827] dark:text-[#F3F3EF] truncate">
                      {subj.title}
                    </h3>
                    <span className="text-xs font-bold text-[#2563EB] dark:text-[#60A5FA] tabular-nums shrink-0">
                      {subjPercent}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#6B7280] dark:text-[#8E95A2] truncate">
                      {subj.teacher}
                    </span>
                    <span className="text-[10px] text-gray-400 shrink-0 tabular-nums">
                      {subjCompletedTopics}/{subjTotalTopics} тем
                    </span>
                  </div>
                  <div className="w-full h-1 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                    <div
                      className="h-full bg-[#2563EB] rounded-full transition-all duration-300"
                      style={{ width: `${subjPercent}%` }}
                    />
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-300 dark:text-gray-600 shrink-0" />
              </button>
            );
          })}
        </div>

        {/* Subjects Grid (Tablet & Desktop >= md) */}
        <div className="hidden md:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {subjectList.map((subj) => {
            const meta = getSubjectMeta(subj.id);
            const Icon = meta.icon;
            const subjProgress = allProgress[subj.id] || (subj.id === securitySubject?.id ? progress : undefined);
            
            const subjTotalTopics = subj.topics.length;
            const subjCompletedTopics = subjProgress 
              ? subj.topics.filter(t => subjProgress.topicStatuses[t.id] === 'completed').length
              : 0;
            const subjPercent = subjTotalTopics > 0 
              ? Math.round((subjCompletedTopics / subjTotalTopics) * 100)
              : 0;

            return (
              <div 
                key={subj.id}
                onClick={() => handleCardClick(subj)}
                className="group relative p-5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] hover:border-[#2563EB] dark:hover:border-[#3B82F6] shadow-sm hover:shadow-md hover:shadow-blue-500/10 transition-all cursor-pointer flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className={`w-10 h-10 rounded-xl ${meta.iconBg} flex items-center justify-center font-bold`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${meta.badgeBg}`}>
                      {meta.tag}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-[#111827] dark:text-[#F3F3EF] group-hover:text-[#2563EB] dark:group-hover:text-[#60A5FA] transition-colors line-clamp-2 leading-snug">
                      {subj.title}
                    </h3>
                    <span className="text-xs text-[#6B7280] dark:text-[#8E95A2] mt-1.5 block">
                      {subj.teacher.includes(',') ? 'Преподаватели: ' : 'Преподаватель: '}
                      <strong className="text-[#374151] dark:text-[#D1D5DB] font-medium">{subj.teacher}</strong>
                    </span>
                    <span className="text-[11px] text-gray-400 mt-0.5 block">
                      {subj.totalHours} ч ({subj.theoryHours} теор. / {subj.practiceHours} практ.)
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-gray-100 dark:border-gray-800/80">
                  <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span className="text-gray-500 text-[11px]">Прогресс</span>
                    <span className="text-[#2563EB] dark:text-[#60A5FA]">{subjPercent}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden mb-3">
                    <div 
                      className="h-full bg-[#2563EB] rounded-full transition-all duration-500"
                      style={{ width: `${subjPercent}%` }}
                    ></div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#6B7280] dark:text-[#8E95A2]">
                    <span>{subjTotalTopics} тем • {subj.practicalWorks.length} практ.</span>
                    <div className="flex items-center gap-1 font-semibold text-[#2563EB] dark:text-[#60A5FA] group-hover:translate-x-1 transition-transform">
                      <span>К карте</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Clean placeholder card for remaining subjects of group 37В */}
          {subjectList.length === 1 && (
            <div className="p-5 rounded-2xl border-2 border-dashed border-[#E5E7EB] dark:border-[#262A32] bg-white/50 dark:bg-[#15181E]/40 flex flex-col justify-between space-y-4">
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 flex items-center justify-center">
                    <Clock className="w-5 h-5" />
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                    Подключение
                  </span>
                </div>

                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#111827] dark:text-[#F3F3EF] leading-snug">
                    Остальные дисциплины группы 37В
                  </h3>
                  <p className="text-xs text-[#6B7280] dark:text-[#8E95A2] mt-1.5 leading-relaxed">
                    Будут добавлены вторым агентом по программе обучения Лидского колледжа (ПМС, ТЭСВТ, СТОИ и др.).
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 dark:border-gray-800/80 text-[11px] text-[#6B7280] dark:text-[#8E95A2] flex items-center justify-between">
                <span>Текущий активный: Основы ИБ</span>
                <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">В процессе</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Upcoming events & Motivation quote */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upcoming events list */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
              Ближайшие события
            </h3>
            <button 
              onClick={onOpenSchedule}
              className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
            >
              Расписание →
            </button>
          </div>

          <div className="space-y-3">
            {[
              {
                date: '22 ноя',
                title: 'Тест 1.1: Термины и базовые понятия информационной безопасности',
                meta: 'Основы ИБ • 10:00 • 15 мин • Преп. Селедцов А.И.',
                subjectId: 'secbasics'
              },
              {
                date: '24 ноя',
                title: 'Тест 1.2: Концепция комплексной защиты информации',
                meta: 'Основы ИБ • 12:00 • 15 мин • Преп. Селедцов А.И.',
                subjectId: 'secbasics'
              },
              {
                date: '26 ноя',
                title: 'Практическая работа № 1: Определение нормативных требований ИБ',
                meta: 'Основы ИБ • 14:00 • Компьютерный класс 304',
                subjectId: 'secbasics'
              },
              {
                date: '29 ноя',
                title: 'Тест 2.1: Виды и формы представления информации',
                meta: 'Основы ИБ • 09:00 • 15 мин',
                subjectId: 'secbasics'
              }
            ].map((evt, idx) => (
              <div 
                key={idx}
                onClick={() => {
                  const targetSubj = subjectList.find(s => s.id === evt.subjectId) || primarySubject;
                  if (targetSubj) handleCardClick(targetSubj);
                }}
                className="flex items-center justify-between p-3.5 rounded-xl hover:bg-gray-50 dark:hover:bg-[#181B21] transition-colors border border-transparent hover:border-gray-200 dark:hover:border-gray-800 cursor-pointer"
              >
                <div className="flex items-center gap-4">
                  <div className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-xs font-bold text-[#111827] dark:text-[#F3F3EF] shrink-0">
                    {evt.date}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs sm:text-sm font-semibold text-[#111827] dark:text-[#F3F3EF] leading-snug">
                      {evt.title}
                    </span>
                    <span className="text-[11px] text-[#6B7280] dark:text-[#8E95A2]">
                      {evt.meta}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400" />
              </div>
            ))}
          </div>
        </div>

        {/* Motivation Quote Card */}
        <div className="p-6 rounded-2xl bg-gradient-to-br from-gray-50 to-gray-100 dark:from-[#15181E] dark:to-[#181B21] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <span className="text-[11px] uppercase tracking-wider font-bold text-[#2563EB] dark:text-[#60A5FA]">
              Фокус недели
            </span>
            <blockquote className="text-base sm:text-lg font-medium text-[#111827] dark:text-[#F3F3EF] leading-relaxed italic">
              «Маленькие шаги каждый день приводят к большим результатам.»
            </blockquote>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-gray-200/70 dark:border-gray-800 text-xs text-[#6B7280] dark:text-[#8E95A2]">
            <span>Study OS • Колледж</span>
            <ShieldCheck className="w-4 h-4 text-blue-500" />
          </div>
        </div>
      </div>
    </div>
  );
};
