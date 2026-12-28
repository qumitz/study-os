import React, { useEffect, useRef, useState } from 'react';
import { X, FastForward, Loader2 } from 'lucide-react';
import { Subject } from '../types';
import { getAvailableGroups } from '../lib/groupRegistry';
import { computeCurriculumFastForward, fastForwardGroupCurriculum } from '../lib/curriculumSync';

interface FastForwardTopicModalProps {
  isOpen: boolean;
  onClose: () => void;
  subject: Subject;
  allSubjects?: Subject[];
  initialTopicId?: string;
  initialGroupName?: string;
  currentTeacherName?: string;
  onSuccess?: (affectedStudents: number, completedTopics: number) => void;
}

export const FastForwardTopicModal = (props: FastForwardTopicModalProps) =>
  props.isOpen ? <TopicDialog {...props} /> : null;

const field = 'mt-1 block w-full min-w-0 h-11 rounded-lg border border-rule bg-panel px-3 text-sm text-ink truncate';

function TopicDialog({
  subject, allSubjects, initialGroupName, initialTopicId, currentTeacherName, onClose, onSuccess
}: FastForwardTopicModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const groups = getAvailableGroups();
  const subjects = allSubjects?.length ? allSubjects : [subject];
  const [group, setGroup] = useState(groups.some(g => g.name === initialGroupName) ? initialGroupName! : '');
  const [subjectId, setSubjectId] = useState(subject.id);
  const active = subjects.find(s => s.id === subjectId) ?? subject;
  const [topicId, setTopicId] = useState(initialTopicId ?? '');
  const [grade, setGrade] = useState(false);
  const [score, setScore] = useState(8);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [result, setResult] = useState('');
  const { precedingTopics, targetTopic } = computeCurriculumFastForward(active, topicId);
  const count = precedingTopics.length;

  async function submit() {
    if (busy || !targetTopic || !group || result) return;
    setBusy(true);
    setError(false);
    try {
      const res = await fastForwardGroupCurriculum({
        groupName: group, subject: active, targetTopicId: topicId,
        teacherName: currentTeacherName, assignGrades: grade && count > 0, defaultScore: score
      });
      if (!res.success) return setError(true);
      setResult('Тема сохранена для группы. Если студенты не видят её, попросите обновить страницу.');
      onSuccess?.(res.affectedStudentsCount, res.completedCount);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="move-title" onCancel={e => {
      e.preventDefault();
      if (!busy) onClose();
    }} className="m-auto w-[calc(100%-24px)] max-w-xl max-h-[92dvh] rounded-2xl border border-rule bg-panel text-ink backdrop:bg-black/50">
      <header className="flex items-center gap-3 border-b border-rule px-4 sm:px-6 py-3">
        <FastForward className="text-accent shrink-0" size={20} />
        <h2 id="move-title" className="flex-1 font-semibold text-lg">Перевести группу к теме</h2>
        <button type="button" title="Закрыть" aria-label="Закрыть" disabled={busy} onClick={onClose} className="p-3 rounded-lg hover:bg-raised"><X size={18}/></button>
      </header>
      <fieldset disabled={busy || !!result} onChange={() => setError(false)} className="min-w-0 space-y-4 p-4 sm:p-6 text-sm font-medium">
        <label className="block">Группа
          <select className={field} value={group} onChange={e => setGroup(e.target.value)}>
            <option value="" disabled>Выберите группу</option>
            {groups.map(g => <option key={g.id} value={g.name}>{g.name} · {g.course} курс</option>)}
            <option value="Все группы">Все группы колледжа</option>
          </select>
        </label>
        <label className="block">Предмет
          <select className={field} value={subjectId} onChange={e => {
            setSubjectId(e.target.value);
            setTopicId('');
            setGrade(false);
          }}>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </label>
        <label className="block">Тема занятия
          <select className={field} disabled={!active.topics.length} value={topicId} onChange={e => setTopicId(e.target.value)}>
            <option value="" disabled>{active.topics.length ? 'Выберите тему' : 'В плане пока нет тем'}</option>
            {active.topics.map(t => <option key={t.id} value={t.id}>{t.code} — {t.title}</option>)}
          </select>
        </label>
        {targetTopic && <>
          <section aria-live="polite" className="rounded-xl bg-raised p-4 space-y-2 break-words">
            <p className="text-xs text-accent font-semibold">{group || 'Группа не выбрана'} · {active.title}</p>
            <p className="text-base font-semibold">{targetTopic.code} — {targetTopic.title}</p>
            {count ? <details className="text-muted font-normal">
              <summary className="cursor-pointer">Автоматический зачёт прошлых тем ({count})</summary>
              <ul className="mt-2 space-y-1">{precedingTopics.map(t => <li key={t.id}>{t.code} — {t.title}</li>)}</ul>
            </details> : <p className="text-muted">Первая тема. Зачётов нет.</p>}
          </section>
          {count > 0 && <label className="flex items-center gap-3">
            <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={grade} onChange={e => setGrade(e.target.checked)}/>
            Выставить оценки за прошлые темы
          </label>}
          {grade && count > 0 && <label className="block">Оценка
            <select className={field} value={score} onChange={e => setScore(Number(e.target.value))}>
              {Array.from({length:10}, (_,i) => <option key={i}>{i+1}</option>)}
            </select>
          </label>}
        </>}
      </fieldset>
      <footer className="border-t border-rule p-4 sm:px-6 space-y-3">
        {error && <p role="alert" className="text-sm text-ink">Сохранение не подтверждено. Проверьте соединение и текущую тему группы перед повтором.</p>}
        {result && <p role="status" className="text-sm">{result}</p>}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose} className="px-4 py-3 text-sm rounded-lg hover:bg-raised">{result ? 'Готово' : 'Отмена'}</button>
          {!result && <button type="button" disabled={busy || !group || !targetTopic} onClick={submit}
            className="flex items-center justify-center gap-2 rounded-lg bg-action hover:bg-action-hover px-4 py-3 text-white text-sm font-semibold disabled:opacity-60">
            {busy && <Loader2 size={16} className="motion-safe:animate-spin"/>}
            {busy ? 'Сохраняем…' : group === 'Все группы' ? 'Перевести все группы' : 'Перевести группу'}
          </button>}
        </div>
      </footer>
    </dialog>
  );
}
