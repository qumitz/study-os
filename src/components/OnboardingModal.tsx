import React, { useState, useEffect, useMemo } from 'react';
import { User, UserRole, Institution, CollegeGroup } from '../types';
import {
  GraduationCap,
  Users,
  ArrowRight,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  Building2,
  Lock,
  MapPin
} from 'lucide-react';
import {
  getAvailableInstitutions,
  getGroupsForInstitution,
  verifyGroupPassword
} from '../lib/groupRegistry';

interface OnboardingModalProps {
  user: User;
  onComplete: (updatedUser: User) => Promise<void> | void;
  onLogout: () => void;
  allowCancel?: boolean;
  onCancel?: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  user,
  onComplete,
  onLogout,
  allowCancel = false,
  onCancel
}) => {
  const [institutions, setInstitutions] = useState<Institution[]>(() => getAvailableInstitutions());
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(user.institutionId || '');
  const [step, setStep] = useState<'institution' | 'details'>(user.institutionId ? 'details' : 'institution');

  const [fullName, setFullName] = useState<string>(user.name || '');
  const [selectedRole, setSelectedRole] = useState<UserRole>(user.role === 'teacher' ? 'teacher' : 'student');
  const [selectedGroup, setSelectedGroup] = useState<string>(user.group && user.group !== 'Все группы' ? user.group : '');
  const [groupPasswordInput, setGroupPasswordInput] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      setInstitutions(getAvailableInstitutions());
    };
    window.addEventListener('study_os_groups_updated', refresh);
    window.addEventListener('study_os_global_state_updated', refresh);
    return () => {
      window.removeEventListener('study_os_groups_updated', refresh);
      window.removeEventListener('study_os_global_state_updated', refresh);
    };
  }, []);

  const selectedInstitution = useMemo(
    () => institutions.find((i) => i.id === selectedInstitutionId) || null,
    [institutions, selectedInstitutionId]
  );

  const institutionGroups: CollegeGroup[] = useMemo(() => {
    if (!selectedInstitutionId) return [];
    return getGroupsForInstitution(selectedInstitutionId);
  }, [selectedInstitutionId, institutions]);

  const selectedGroupObj = useMemo(
    () => institutionGroups.find((g) => g.name === selectedGroup || g.id === selectedGroup) || null,
    [institutionGroups, selectedGroup]
  );

  const requiresGroupPassword = Boolean(
    selectedRole === 'student' &&
    selectedGroupObj?.accessPassword &&
    selectedGroupObj.accessPassword.trim().length > 0
  );

  const handleChooseInstitution = (instId: string) => {
    setSelectedInstitutionId(instId);
    const groups = getGroupsForInstitution(instId);
    if (!groups.some((g) => g.name === selectedGroup)) {
      setSelectedGroup('');
    }
    setGroupPasswordInput('');
    setError(null);
    setStep('details');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedInstitution) {
      setError('Пожалуйста, выберите учебное заведение.');
      setStep('institution');
      return;
    }

    const trimmed = fullName.trim();
    if (!trimmed) {
      setError('Пожалуйста, укажите ваше реальное ФИО.');
      return;
    }

    if (selectedRole === 'student') {
      if (!selectedGroupObj) {
        setError('Пожалуйста, выберите учебную группу в этом учреждении.');
        return;
      }

      const pwdCheck = verifyGroupPassword(selectedGroupObj.name, groupPasswordInput);
      if (!pwdCheck.ok) {
        setError(pwdCheck.error || 'Неверный пароль группы.');
        return;
      }
    }

    setIsLoading(true);

    const updatedUser: User = {
      ...user,
      name: trimmed,
      institutionId: selectedInstitution.id,
      institutionName: selectedInstitution.name,
      group: selectedRole === 'teacher' ? 'Все группы' : selectedGroupObj!.name,
      course: selectedRole === 'teacher' ? 0 : selectedGroupObj!.course,
      role: user.role === 'admin' ? 'admin' : selectedRole,
      needsOnboarding: false
    };

    try {
      await onComplete(updatedUser);
    } catch (err: any) {
      setError(err?.message || 'Не удалось сохранить профиль');
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
      <div
        className="w-full max-w-lg bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-7 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-7 space-y-5 max-h-[92dvh] overflow-y-auto sm:my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-gray-300 dark:bg-gray-700 rounded-full mx-auto sm:hidden" />
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] mx-auto flex items-center justify-center shadow-xs">
            {step === 'institution' ? <Building2 className="w-6 h-6" /> : <GraduationCap className="w-6 h-6" />}
          </div>
          <h2 className="text-xl font-bold text-[#111827] dark:text-[#F3F3EF] tracking-tight">
            {step === 'institution' ? 'Выберите учебное заведение' : 'Настройка профиля и группы'}
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm mx-auto">
            {step === 'institution'
              ? 'Укажите учреждение образования, к которому вы относитесь, чтобы увидеть доступные группы и дисциплины.'
              : 'Выберите вашу роль и учебную группу. При необходимости введите пароль группы от преподавателя.'}
          </p>
        </div>

        {/* Account email info */}
        {user.email && (
          <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-100 dark:border-gray-800/80 flex items-center justify-between gap-2">
            <span className="text-xs text-gray-500 truncate">{user.email}</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Аккаунт подтверждён
            </span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {step === 'institution' ? (
          <div className="space-y-3">
            <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
              {institutions.map((inst) => {
                const groupsCount = getGroupsForInstitution(inst.id).length;
                const isSelected = inst.id === selectedInstitutionId;
                return (
                  <button
                    key={inst.id}
                    type="button"
                    onClick={() => handleChooseInstitution(inst.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-2 ring-blue-500/20'
                        : 'border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-[#181B21] hover:border-blue-400 dark:hover:border-blue-700'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-bold text-[#111827] dark:text-[#F3F3EF] leading-snug">
                          {inst.shortName || inst.name}
                        </div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 line-clamp-2">
                          {inst.name}
                        </div>
                        <div className="flex items-center gap-2 pt-1 text-[11px] text-gray-400">
                          {inst.city && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {inst.city}
                            </span>
                          )}
                          <span>•</span>
                          <span className="text-blue-600 dark:text-blue-400 font-semibold">
                            Групп: {groupsCount}
                          </span>
                        </div>
                      </div>
                    </div>

                    <ArrowRight className="w-4 h-4 text-gray-400 shrink-0" />
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-gray-100 dark:border-gray-800 flex flex-col gap-1.5">
              {allowCancel && onCancel ? (
                <button
                  type="button"
                  onClick={onCancel}
                  className="w-full py-2 text-center text-xs text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 transition-colors cursor-pointer"
                >
                  Отмена
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full py-2 text-center text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors cursor-pointer"
                >
                  Выйти и использовать другой аккаунт
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Chosen Institution Badge */}
            <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-blue-600 dark:text-blue-400 block">
                    Учреждение
                  </span>
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F3EF] truncate block">
                    {selectedInstitution?.shortName || selectedInstitution?.name}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep('institution');
                }}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#15181E] border border-blue-200 dark:border-blue-800 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-50 cursor-pointer shrink-0 flex items-center gap-1"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Сменить</span>
              </button>
            </div>

            {/* Full Name (ФИО) */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                Ваше ФИО (Фамилия Имя Отчество):
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Например: Иванов Иван Иванович"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#1A1E24] border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
              />
            </div>

            {/* Role Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                Ваша роль в учреждении:
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRole('student')}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    selectedRole === 'student'
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20'
                      : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Студент</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedRole('teacher');
                    setError(null);
                  }}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    selectedRole === 'teacher'
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                      : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Преподаватель</span>
                </button>
              </div>
            </div>

            {/* Group Selection & Password - for students */}
            {selectedRole === 'student' ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Учебная группа:
                  </label>
                  {institutionGroups.length === 0 ? (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-300">
                      В этом учреждении пока нет добавленных групп. Выберите другое учреждение или обратитесь к администратору.
                    </div>
                  ) : (
                    <select
                      required
                      value={selectedGroup}
                      onChange={(e) => {
                        setSelectedGroup(e.target.value);
                        setGroupPasswordInput('');
                        setError(null);
                      }}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#1A1E24] border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium cursor-pointer"
                    >
                      <option value="">— Выберите группу —</option>
                      {institutionGroups.map((g) => (
                        <option key={g.id} value={g.name}>
                          {g.accessPassword ? '🔒 ' : ''}Группа {g.name} ({g.course} курс — {g.specialty})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {requiresGroupPassword && (
                  <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/50 space-y-2 animate-in fade-in">
                    <label className="text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>Пароль доступа для группы {selectedGroupObj?.name}:</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={groupPasswordInput}
                      onChange={(e) => setGroupPasswordInput(e.target.value)}
                      placeholder="Введите пароль группы"
                      className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-white dark:bg-[#15181E] border border-amber-300 dark:border-amber-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <span className="text-[11px] text-amber-700/80 dark:text-amber-300/80 block">
                      Эта группа защищена паролем. Уточните пароль у куратора или администратора.
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-900/40 flex items-start gap-2.5">
                <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                    Доступ ко всем группам учреждения
                  </p>
                  <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80 leading-relaxed">
                    Преподавателю доступны журналы групп. Переключаться между группами можно в любой момент прямо в журнале.
                  </p>
                </div>
              </div>
            )}

            {/* Action buttons */}
            <div className="pt-2 space-y-2">
              <button
                type="submit"
                disabled={isLoading || !fullName.trim() || (selectedRole === 'student' && !selectedGroupObj)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm transition-colors shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Сохранение профиля...</span>
                  </>
                ) : (
                  <>
                    <span>Войти в Study OS</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {allowCancel && onCancel ? (
                <button
                  type="button"
                  onClick={onCancel}
                  className="w-full py-2 text-center text-xs text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 transition-colors cursor-pointer"
                >
                  Отмена
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full py-2 text-center text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors cursor-pointer"
                >
                  Использовать другой аккаунт
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
