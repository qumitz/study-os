import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Edit3,
  Trash2,
  BookOpen,
  CheckSquare,
  FlaskConical,
  Layers,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  FileText,
  Save,
  X,
  Copy,
  AlertCircle
} from 'lucide-react';
import { Subject, Topic, Section, PracticalWork } from '../types';
import { AdminTopicEditor } from './AdminTopicEditor';

interface AdminSubjectContentManagerProps {
  subject: Subject;
  onUpdateSubject: (subjectId: string, patch: Partial<Subject>) => void;
  onSaveSubjectTopics: (subjectId: string, topics: Topic[]) => void;
  onResetSubject?: (subjectId: string) => void;
  hasOverrides?: boolean;
  onClose: () => void;
  onToast: (text: string, type?: 'success' | 'error') => void;
}

export const AdminSubjectContentManager: React.FC<AdminSubjectContentManagerProps> = ({
  subject,
  onUpdateSubject,
  onSaveSubjectTopics,
  onResetSubject,
  hasOverrides = false,
  onClose,
  onToast
}) => {
  const [subTab, setSubTab] = useState<'topics' | 'practicals' | 'sections'>('topics');
  const [searchQuery, setSearchQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<string>('all');

  // Topic Editor state (for both editing existing & creating new topic)
  const [editingTopic, setEditingTopic] = useState<Topic | null>(null);
  const [isCreatingTopic, setIsCreatingTopic] = useState(false);

  // Practical / Independent work modal state
  const [editingPractical, setEditingPractical] = useState<PracticalWork | null>(null);
  const [isPracticalModalOpen, setIsPracticalModalOpen] = useState(false);
  const [prNumber, setPrNumber] = useState(1);
  const [prTitle, setPrTitle] = useState('');
  const [prType, setPrType] = useState<'practical' | 'lab' | 'independent'>('practical');
  const [prHours, setPrHours] = useState(2);
  const [prGoals, setPrGoals] = useState('');
  const [prTasksText, setPrTasksText] = useState('');
  const [prSampleReport, setPrSampleReport] = useState('');

  // Section modal state
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [secRoman, setSecRoman] = useState('I');
  const [secTitle, setSecTitle] = useState('');
  const [secHours, setSecHours] = useState(10);
  const [secPracticeHours, setSecPracticeHours] = useState(4);

  const isCustomSubject = subject.id.startsWith('custom-subj-');

  const filteredTopics = useMemo(() => {
    return (subject.topics || []).filter((t) => {
      const matchSection = sectionFilter === 'all' || t.sectionId === sectionFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q);
      return matchSection && matchSearch;
    });
  }, [subject.topics, sectionFilter, searchQuery]);

  const testsCount = useMemo(
    () => (subject.topics || []).filter((t) => Boolean(t.test)).length,
    [subject.topics]
  );

  // Compute safe position on SkillTree canvas for a new topic
  const computeNextPosition = (topics: Topic[]) => {
    if (topics.length === 0) return { x: 260, y: 120 };
    const last = topics[topics.length - 1];
    const col = topics.length % 2;
    return {
      x: col === 0 ? 180 : 480,
      y: (last?.position?.y || 120) + (col === 0 ? 160 : 80)
    };
  };

  const handleStartNewTopic = (asExam = false) => {
    const topics = subject.topics || [];
    const defaultSectionId =
      sectionFilter !== 'all'
        ? sectionFilter
        : subject.sections?.[0]?.id || 'sec-1';
    const secIndex = (subject.sections || []).findIndex((s) => s.id === defaultSectionId);
    const nextCode = asExam
      ? `С.${topics.filter((t) => t.isExam).length + 1}`
      : `${secIndex >= 0 ? secIndex + 1 : 1}.${topics.length + 1}`;
    const lastTopic = topics[topics.length - 1];

    const newTopic: Topic = {
      id: `${subject.id}-top-${Date.now()}`,
      code: nextCode,
      title: asExam ? 'Самостоятельная / контрольная работа' : 'Новая учебная тема',
      hours: 2,
      sectionId: defaultSectionId,
      shortDescription: 'Краткое описание темы или задания для учащихся.',
      synopsis: {
        summary: 'Основные цели и ключевое содержание материала.',
        keyPoints: ['Ключевой тезис 1', 'Ключевой тезис 2'],
        content: `## ${asExam ? 'Самостоятельная работа' : 'Конспект темы'}\n\nВведите основной текст материала. Сюда можно вставлять изображения через **Ctrl+V** или кнопкой загрузки.`
      },
      test: asExam
        ? {
            id: `test-${Date.now()}`,
            title: `Самостоятельная работа ${nextCode}`,
            durationMinutes: 20,
            maxScore: 10,
            questions: [
              {
                id: `q-${Date.now()}-1`,
                question: 'Вопрос 1...',
                options: ['Вариант A', 'Вариант B', 'Вариант C', 'Вариант D'],
                correctIndex: 0,
                explanation: 'Пояснение к правильному ответу.'
              }
            ]
          }
        : undefined,
      isExam: asExam,
      prerequisites: lastTopic ? [lastTopic.id] : [],
      position: computeNextPosition(topics)
    };

    setIsCreatingTopic(true);
    setEditingTopic(newTopic);
  };

  const handleSaveTopicFromEditor = (updatedTopic: Topic) => {
    const currentTopics = subject.topics || [];
    let nextTopics: Topic[];

    if (isCreatingTopic) {
      nextTopics = [...currentTopics, updatedTopic];
      // Also attach topicId to its section if sections exist
      const nextSections = (subject.sections || []).map((sec) => {
        if (sec.id === updatedTopic.sectionId && !sec.topicIds.includes(updatedTopic.id)) {
          return { ...sec, topicIds: [...sec.topicIds, updatedTopic.id] };
        }
        return sec;
      });
      onUpdateSubject(subject.id, { sections: nextSections, topics: nextTopics });
      onToast(`Тема ${updatedTopic.code} «${updatedTopic.title}» добавлена`, 'success');
    } else {
      nextTopics = currentTopics.map((t) => (t.id === updatedTopic.id ? updatedTopic : t));
      onSaveSubjectTopics(subject.id, nextTopics);
      onToast(`Тема ${updatedTopic.code} сохранена`, 'success');
    }

    setEditingTopic(null);
    setIsCreatingTopic(false);
  };

  const handleDeleteTopic = (topic: Topic) => {
    if (!window.confirm(`Удалить тему ${topic.code} «${topic.title}»?`)) return;
    const nextTopics = (subject.topics || [])
      .filter((t) => t.id !== topic.id)
      .map((t) => ({
        ...t,
        prerequisites: (t.prerequisites || []).filter((pid) => pid !== topic.id)
      }));
    const nextSections = (subject.sections || []).map((sec) => ({
      ...sec,
      topicIds: (sec.topicIds || []).filter((tid) => tid !== topic.id)
    }));
    onUpdateSubject(subject.id, { sections: nextSections, topics: nextTopics });
    onToast(`Тема ${topic.code} удалена`, 'success');
  };

  const handleMoveTopic = (topicId: string, direction: 'up' | 'down') => {
    const list = [...(subject.topics || [])];
    const idx = list.findIndex((t) => t.id === topicId);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= list.length) return;
    [list[idx], list[swapIdx]] = [list[swapIdx], list[idx]];
    onSaveSubjectTopics(subject.id, list);
  };

  const handleDuplicateTopic = (topic: Topic) => {
    const topics = subject.topics || [];
    const copyId = `${subject.id}-top-${Date.now()}`;
    const copy: Topic = {
      ...topic,
      id: copyId,
      code: `${topic.code}-копия`,
      title: `${topic.title} (копия)`,
      position: computeNextPosition(topics),
      test: topic.test
        ? {
            ...topic.test,
            id: `test-${copyId}`
          }
        : undefined
    };
    const nextTopics = [...topics, copy];
    onSaveSubjectTopics(subject.id, nextTopics);
    onToast(`Создана копия темы ${topic.code}`, 'success');
  };

  // Practical / Independent Works CRUD
  const openAddPracticalModal = (defaultType: 'practical' | 'lab' | 'independent' = 'practical') => {
    const works = subject.practicalWorks || [];
    const nextNum = works.length > 0 ? Math.max(...works.map((w) => w.number)) + 1 : 1;
    setEditingPractical(null);
    setPrNumber(nextNum);
    setPrType(defaultType);
    setPrTitle(
      defaultType === 'independent'
        ? 'Самостоятельная работа'
        : defaultType === 'lab'
        ? 'Лабораторная работа'
        : 'Практическая работа'
    );
    setPrHours(2);
    setPrGoals('Закрепить теоретические знания и отработать практические навыки по разделу.');
    setPrTasksText('Изучить задание и методические указания\nВыполнить расчёты / настройку\nОформить отчёт и сформулировать выводы');
    setPrSampleReport('Отчёт оформляется во встроенном редакторе с выводами по каждому пункту.');
    setIsPracticalModalOpen(true);
  };

  const openEditPracticalModal = (work: PracticalWork) => {
    setEditingPractical(work);
    setPrNumber(work.number);
    setPrType(work.workType || 'practical');
    setPrTitle(work.title);
    setPrHours(work.hours);
    setPrGoals(work.goals);
    setPrTasksText((work.tasks || []).join('\n'));
    setPrSampleReport(work.sampleReport || '');
    setIsPracticalModalOpen(true);
  };

  const handleSavePractical = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prTitle.trim()) {
      onToast('Укажите название работы', 'error');
      return;
    }

    const tasks = prTasksText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const works = subject.practicalWorks || [];
    let nextWorks: PracticalWork[];

    if (editingPractical) {
      nextWorks = works.map((w) =>
        w.id === editingPractical.id
          ? {
              ...w,
              number: Number(prNumber) || w.number,
              workType: prType,
              title: prTitle.trim(),
              hours: Number(prHours) || 2,
              goals: prGoals.trim(),
              tasks,
              sampleReport: prSampleReport.trim()
            }
          : w
      );
      onToast(`Работа №${prNumber} обновлена`, 'success');
    } else {
      const nextId = works.length > 0 ? Math.max(...works.map((w) => w.id)) + 1 : 1;
      const newWork: PracticalWork = {
        id: nextId,
        number: Number(prNumber) || works.length + 1,
        workType: prType,
        title: prTitle.trim(),
        hours: Number(prHours) || 2,
        goals: prGoals.trim(),
        tasks,
        sampleReport: prSampleReport.trim()
      };
      nextWorks = [...works, newWork];
      onToast(`Работа №${newWork.number} добавлена`, 'success');
    }

    onUpdateSubject(subject.id, { practicalWorks: nextWorks });
    setIsPracticalModalOpen(false);
    setEditingPractical(null);
  };

  const handleDeletePractical = (work: PracticalWork) => {
    if (!window.confirm(`Удалить работу №${work.number} «${work.title}»?`)) return;
    const nextWorks = (subject.practicalWorks || []).filter((w) => w.id !== work.id);
    onUpdateSubject(subject.id, { practicalWorks: nextWorks });
    onToast(`Работа №${work.number} удалена`, 'success');
  };

  // Sections CRUD
  const openAddSectionModal = () => {
    setEditingSection(null);
    setSecRoman(`${(subject.sections?.length || 0) + 1}`);
    setSecTitle('');
    setSecHours(10);
    setSecPracticeHours(4);
    setIsSectionModalOpen(true);
  };

  const openEditSectionModal = (sec: Section) => {
    setEditingSection(sec);
    setSecRoman(sec.romanNum);
    setSecTitle(sec.title);
    setSecHours(sec.hours);
    setSecPracticeHours(sec.practiceHours);
    setIsSectionModalOpen(true);
  };

  const handleSaveSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!secTitle.trim()) {
      onToast('Укажите название раздела', 'error');
      return;
    }

    const sections = subject.sections || [];
    let nextSections: Section[];
    if (editingSection) {
      nextSections = sections.map((s) =>
        s.id === editingSection.id
          ? {
              ...s,
              romanNum: secRoman.trim() || s.romanNum,
              title: secTitle.trim(),
              hours: Number(secHours) || 0,
              practiceHours: Number(secPracticeHours) || 0
            }
          : s
      );
      onToast('Раздел обновлён', 'success');
    } else {
      const newSec: Section = {
        id: `${subject.id}-sec-${Date.now()}`,
        romanNum: secRoman.trim() || 'Раздел',
        title: secTitle.trim(),
        hours: Number(secHours) || 0,
        practiceHours: Number(secPracticeHours) || 0,
        topicIds: []
      };
      nextSections = [...sections, newSec];
      onToast('Раздел добавлен', 'success');
    }

    onUpdateSubject(subject.id, { sections: nextSections });
    setIsSectionModalOpen(false);
    setEditingSection(null);
  };

  const handleDeleteSection = (sec: Section) => {
    if (!window.confirm(`Удалить раздел «${sec.title}»? Темы раздела останутся в списке.`)) return;
    const nextSections = (subject.sections || []).filter((s) => s.id !== sec.id);
    onUpdateSubject(subject.id, { sections: nextSections });
    onToast('Раздел удалён', 'success');
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Top Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer shrink-0"
            title="Назад к списку дисциплин"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-md text-xs font-bold font-mono bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                {subject.shortTitle || subject.code}
              </span>
              <h2 className="text-base sm:text-lg font-bold text-[#111827] dark:text-[#F3F3EF]">
                Конструктор контента: {subject.title}
              </h2>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {subject.sections?.length || 0} разделов • {subject.topics?.length || 0} тем • {testsCount} тестов/самостоек • {subject.practicalWorks?.length || 0} практ./самост. работ
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isCustomSubject && hasOverrides && onResetSubject && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Сбросить все ручные правки по дисциплине «${subject.title}» к исходным данным?`)) {
                  onResetSubject(subject.id);
                  onToast('Изменения по предмету сброшены к исходным', 'success');
                }
              }}
              className="px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-amber-100 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Сбросить к исходным</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-xs font-semibold cursor-pointer hover:opacity-90"
          >
            Готово
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-800 pb-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setSubTab('topics')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer shrink-0 transition-all ${
            subTab === 'topics'
              ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
              : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Темы, тексты и тесты ({subject.topics?.length || 0})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('practicals')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer shrink-0 transition-all ${
            subTab === 'practicals'
              ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
              : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <FlaskConical className="w-4 h-4" />
          <span>Практические и самостойки ({subject.practicalWorks?.length || 0})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('sections')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer shrink-0 transition-all ${
            subTab === 'sections'
              ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
              : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Разделы ({subject.sections?.length || 0})</span>
        </button>
      </div>

      {/* SUBTAB 1: TOPICS, TEXTS & TESTS */}
      {subTab === 'topics' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по коду или названию темы..."
                className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] cursor-pointer"
              >
                <option value="all">Все разделы</option>
                {(subject.sections || []).map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.romanNum}: {sec.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => handleStartNewTopic(false)}
                className="px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Добавить тему</span>
              </button>
              <button
                type="button"
                onClick={() => handleStartNewTopic(true)}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <CheckSquare className="w-4 h-4" />
                <span>Добавить самостойку / ОКР</span>
              </button>
            </div>
          </div>

          {filteredTopics.length === 0 ? (
            <div className="p-10 rounded-2xl bg-white dark:bg-[#15181E] border border-dashed border-gray-300 dark:border-gray-700 text-center space-y-2">
              <BookOpen className="w-8 h-8 text-gray-400 mx-auto" />
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Темы не найдены</p>
              <p className="text-xs text-gray-500">Добавьте новую тему с конспектом и тестом кнопкой выше.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTopics.map((topic, idx) => {
                const sec = subject.sections?.find((s) => s.id === topic.sectionId);
                return (
                  <div
                    key={topic.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-blue-500/30 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md text-xs font-bold font-mono bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                          {topic.code}
                        </span>
                        <h4 className="text-sm font-bold text-[#111827] dark:text-[#F3F3EF] truncate">
                          {topic.title}
                        </h4>
                        {topic.isExam && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                            ОКР / Самостойка
                          </span>
                        )}
                        {topic.test ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            Тест ({topic.test.questions.length} вопр.)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                            Без теста
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 line-clamp-1">
                        {sec ? `${sec.romanNum}: ${sec.title} • ` : ''}
                        {topic.hours} ч. • Конспект: {topic.synopsis?.content?.length || 0} симв.
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        disabled={idx === 0 || searchQuery.length > 0 || sectionFilter !== 'all'}
                        onClick={() => handleMoveTopic(topic.id, 'up')}
                        title="Переместить выше"
                        className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-500 hover:text-gray-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === filteredTopics.length - 1 || searchQuery.length > 0 || sectionFilter !== 'all'}
                        onClick={() => handleMoveTopic(topic.id, 'down')}
                        title="Переместить ниже"
                        className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-500 hover:text-gray-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateTopic(topic)}
                        title="Дублировать тему"
                        className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-500 hover:text-blue-600 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsCreatingTopic(false);
                          setEditingTopic(topic);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-indigo-100 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Редактировать</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTopic(topic)}
                        title="Удалить тему"
                        className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: PRACTICAL & INDEPENDENT WORKS */}
      {subTab === 'practicals' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-[#F3F3EF]">
                Практические, лабораторные и самостоятельные работы
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Отображаются у студентов во вкладке «Практика и самостойки» с возможностью сдачи отчёта
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => openAddPracticalModal('practical')}
                className="px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Добавить практическую</span>
              </button>
              <button
                type="button"
                onClick={() => openAddPracticalModal('independent')}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <FileText className="w-4 h-4" />
                <span>Добавить самостойку</span>
              </button>
            </div>
          </div>

          {(!subject.practicalWorks || subject.practicalWorks.length === 0) ? (
            <div className="p-10 rounded-2xl bg-white dark:bg-[#15181E] border border-dashed border-gray-300 dark:border-gray-700 text-center space-y-2">
              <FlaskConical className="w-8 h-8 text-gray-400 mx-auto" />
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Работы пока не добавлены</p>
              <p className="text-xs text-gray-500">Создайте первую практическую или самостоятельную работу для этой дисциплины.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {subject.practicalWorks.map((work) => (
                <div
                  key={work.id}
                  className="p-5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-lg text-xs font-bold ${
                          work.workType === 'independent'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : work.workType === 'lab'
                            ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300'
                            : 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                        }`}
                      >
                        {work.workType === 'independent'
                          ? `Самостоятельная №${work.number}`
                          : work.workType === 'lab'
                          ? `Лабораторная №${work.number}`
                          : `Практическая №${work.number}`}
                      </span>
                      <span className="text-xs text-gray-500">{work.hours} ч.</span>
                    </div>

                    <h4 className="text-sm font-bold text-[#111827] dark:text-[#F3F3EF]">
                      {work.title}
                    </h4>
                    <p className="text-xs text-gray-500 line-clamp-2">{work.goals}</p>
                    <p className="text-[11px] text-gray-400">Пунктов задания: {work.tasks?.length || 0}</p>
                  </div>

                  <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEditPracticalModal(work)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-indigo-100 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Редактировать</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePractical(work)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      title="Удалить работу"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: SECTIONS */}
      {subTab === 'sections' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-[#F3F3EF]">
                Разделы учебной программы ({subject.sections?.length || 0})
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">Группировка тем по тематическим разделам</p>
            </div>
            <button
              type="button"
              onClick={openAddSectionModal}
              className="px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Добавить раздел</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {(subject.sections || []).map((sec) => {
              const count = (subject.topics || []).filter((t) => t.sectionId === sec.id).length;
              return (
                <div
                  key={sec.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-mono">
                        {sec.romanNum}
                      </span>
                      <h4 className="text-sm font-bold text-[#111827] dark:text-[#F3F3EF]">{sec.title}</h4>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {sec.hours} ч. ({sec.practiceHours} ч. практ.) • Тем в разделе: {count}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditSectionModal(sec)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Изменить</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSection(sec)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Enhanced Topic Editor Modal */}
      {editingTopic && (
        <AdminTopicEditor
          topic={editingTopic}
          isOpen={Boolean(editingTopic)}
          sections={subject.sections}
          allTopics={subject.topics}
          onClose={() => {
            setEditingTopic(null);
            setIsCreatingTopic(false);
          }}
          onSave={handleSaveTopicFromEditor}
        />
      )}

      {/* Practical / Independent Work Modal */}
      {isPracticalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
          onClick={() => setIsPracticalModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-6 shadow-2xl space-y-4 my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                {editingPractical ? `Редактирование работы №${editingPractical.number}` : 'Новая практическая / самостоятельная работа'}
              </h3>
              <button
                type="button"
                onClick={() => setIsPracticalModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePractical} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Тип работы:</label>
                  <select
                    value={prType}
                    onChange={(e) => setPrType(e.target.value as 'practical' | 'lab' | 'independent')}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                  >
                    <option value="practical">Практическая</option>
                    <option value="lab">Лабораторная</option>
                    <option value="independent">Самостойка</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Номер №:</label>
                  <input
                    type="number"
                    min={1}
                    value={prNumber}
                    onChange={(e) => setPrNumber(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Часы:</label>
                  <input
                    type="number"
                    min={1}
                    value={prHours}
                    onChange={(e) => setPrHours(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Название работы:</label>
                <input
                  type="text"
                  required
                  value={prTitle}
                  onChange={(e) => setPrTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Цель работы:</label>
                <textarea
                  rows={2}
                  value={prGoals}
                  onChange={(e) => setPrGoals(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Задания (каждый пункт с новой строки):</label>
                <textarea
                  rows={4}
                  value={prTasksText}
                  onChange={(e) => setPrTasksText(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Требования к отчёту:</label>
                <input
                  type="text"
                  value={prSampleReport}
                  onChange={(e) => setPrSampleReport(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsPracticalModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Сохранить работу</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Section Modal */}
      {isSectionModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setIsSectionModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                {editingSection ? 'Редактировать раздел' : 'Новый раздел'}
              </h3>
              <button
                type="button"
                onClick={() => setIsSectionModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSection} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Номер:</label>
                  <input
                    type="text"
                    value={secRoman}
                    onChange={(e) => setSecRoman(e.target.value)}
                    placeholder="Раздел I"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Всего ч.:</label>
                  <input
                    type="number"
                    min={0}
                    value={secHours}
                    onChange={(e) => setSecHours(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Практ. ч.:</label>
                  <input
                    type="number"
                    min={0}
                    value={secPracticeHours}
                    onChange={(e) => setSecPracticeHours(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Название раздела:</label>
                <input
                  type="text"
                  required
                  value={secTitle}
                  onChange={(e) => setSecTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsSectionModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Сохранить</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
