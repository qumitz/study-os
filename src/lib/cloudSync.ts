import {
  CollegeGroup,
  Institution,
  ScheduleItem,
  StudentGradeRecord,
  Subject,
  TeacherRecord,
  Topic,
  UserRole
} from '../types';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';

export const GLOBAL_STATE_ID = 'global';
export const FALLBACK_SUBMISSION_STATE_ID = '__study_os_global_state__';
export const LAST_RESET_EPOCH_KEY = 'study_os_last_reset_epoch';

export interface GroupCheckpointRecord {
  groupName: string;
  subjectId: string;
  targetTopicId: string;
  targetTopicCode: string;
  targetTopicTitle: string;
  completedTopicIds: string[];
  setBy?: string;
  updatedAt: string;
  defaultScore?: number;
}

export interface GlobalCloudState {
  institutions?: Institution[];
  deletedInstitutionIds?: string[];
  groups?: CollegeGroup[];
  deletedGroupIdentifiers?: string[];
  teachers?: TeacherRecord[];
  scheduleItems?: ScheduleItem[];
  customSubjects?: Subject[];
  subjectOverrides?: Record<string, Partial<Subject>>;
  customSubjectTopics?: Record<string, Topic[]>;
  groupCheckpoints?: Record<string, GroupCheckpointRecord>;
  manualStudents?: Record<string, StudentGradeRecord[]>;
  deletedUserIdentifiers?: string[];
  assignedRoles?: Record<string, UserRole>;
  progressResetEpoch?: number;
  syncV2ResetDone?: boolean;
  updatedAt?: string;
}

let cachedCloudState: GlobalCloudState = {};
let bootstrapPromise: Promise<GlobalCloudState | null> | null = null;

/**
 * Check if an error indicates the site_state table doesn't exist yet
 */
function isMissingTableError(error: any): boolean {
  if (!error) return false;
  const msg = String(error.message || error.details || '').toLowerCase();
  const code = String(error.code || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('site_state')
  );
}

/**
 * Fetch global cloud state from Supabase (site_state table, with practical_submissions fallback)
 */
export async function fetchGlobalCloudState(): Promise<GlobalCloudState | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('site_state')
      .select('data, updated_at')
      .eq('id', GLOBAL_STATE_ID)
      .maybeSingle();

    if (!error) {
      if (data?.data && typeof data.data === 'object') {
        cachedCloudState = { ...(data.data as GlobalCloudState), updatedAt: data.updated_at };
        return cachedCloudState;
      }
      return {};
    }

    if (!isMissingTableError(error)) {
      console.warn('site_state read warning:', error.message);
    }
  } catch {
    // Fallback below
  }

  // Fallback: read from reserved row in practical_submissions
  try {
    const { data: subRow, error: subError } = await client
      .from('practical_submissions')
      .select('content_html, updated_at')
      .eq('id', FALLBACK_SUBMISSION_STATE_ID)
      .maybeSingle();

    if (!subError && subRow?.content_html) {
      const parsed = JSON.parse(subRow.content_html) as GlobalCloudState;
      cachedCloudState = { ...parsed, updatedAt: subRow.updated_at };
      return cachedCloudState;
    }
  } catch (e) {
    console.warn('Fallback global state read failed:', e);
  }

  return null;
}

/**
 * Save global cloud state to Supabase
 */
export async function saveGlobalCloudState(state: GlobalCloudState): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const payload: GlobalCloudState = {
    ...state,
    updatedAt: new Date().toISOString()
  };
  cachedCloudState = payload;

  try {
    const { error } = await client
      .from('site_state')
      .upsert(
        {
          id: GLOBAL_STATE_ID,
          data: payload,
          updated_at: payload.updatedAt
        },
        { onConflict: 'id' }
      );

    if (!error) {
      return true;
    }

    if (!isMissingTableError(error)) {
      console.warn('site_state write warning:', error.message);
    }
  } catch {
    // Fallback below
  }

  // Fallback: save to reserved row in practical_submissions
  try {
    const { error: subError } = await client
      .from('practical_submissions')
      .upsert(
        {
          id: FALLBACK_SUBMISSION_STATE_ID,
          student_id: '__SYSTEM__',
          student_name: 'Study OS System',
          group_name: '__SYSTEM__',
          subject_id: '__SYSTEM__',
          subject_title: 'Global State',
          work_number: 0,
          work_title: 'Global State',
          content_html: JSON.stringify(payload),
          submitted_at: payload.updatedAt,
          updated_at: payload.updatedAt,
          status: 'draft'
        },
        { onConflict: 'id' }
      );

    if (!subError) {
      return true;
    }
    console.warn('Fallback global state write failed:', subError.message);
  } catch (e) {
    console.warn('Exception saving global cloud state:', e);
  }

  return false;
}

/**
 * Merge a partial update into global cloud state and persist to Supabase
 */
export async function patchGlobalCloudState(patch: Partial<GlobalCloudState>): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const latest = (await fetchGlobalCloudState()) || cachedCloudState || {};
  const merged: GlobalCloudState = {
    ...latest,
    ...patch,
    updatedAt: new Date().toISOString()
  };
  return saveGlobalCloudState(merged);
}

/**
 * Wipe all local progress, journal grades, checkpoints and practical submissions from localStorage
 */
export function wipeLocalProgressCaches(newEpoch?: number): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (
        key.startsWith('study_os_progress_') ||
        key.startsWith('study_os_students_') ||
        key === 'study_os_teacher_grades_37v' ||
        key.startsWith('study_os_group_checkpoint_') ||
        key === 'study_os_practical_submissions'
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));

    if (newEpoch !== undefined) {
      localStorage.setItem(LAST_RESET_EPOCH_KEY, String(newEpoch));
    }
  } catch (e) {
    console.error('Failed to wipe local progress caches:', e);
  }
}

/**
 * Reset ALL progress, grades, checkpoints and practical submissions for ALL users in Supabase and locally
 */
export async function resetAllUsersProgressInDb(): Promise<{ success: boolean; epoch: number; error?: string }> {
  const newEpoch = Date.now();
  const client = getSupabaseClient();

  if (client) {
    try {
      // 1. Delete all student progress rows
      const { error: progErr } = await client
        .from('student_progress')
        .delete()
        .neq('subject_id', '__never_matches__');
      if (progErr) {
        console.warn('Error clearing student_progress:', progErr.message);
      }

      // 2. Delete all practical submissions (keep system fallback row if used)
      const { error: subErr } = await client
        .from('practical_submissions')
        .delete()
        .neq('id', FALLBACK_SUBMISSION_STATE_ID);
      if (subErr) {
        console.warn('Error clearing practical_submissions:', subErr.message);
      }
    } catch (e: any) {
      console.warn('Exception resetting DB progress:', e);
    }
  }

  // 3. Wipe local progress caches
  wipeLocalProgressCaches(newEpoch);

  // 4. Persist reset epoch & clear cloud checkpoints / manual student records
  const latest = (await fetchGlobalCloudState()) || cachedCloudState || {};
  await saveGlobalCloudState({
    ...latest,
    groupCheckpoints: {},
    manualStudents: {},
    progressResetEpoch: newEpoch,
    syncV2ResetDone: true
  });

  // 5. Notify mounted views
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('study_os_progress_updated', { detail: { resetAll: true } }));
    window.dispatchEvent(new CustomEvent('study_os_practical_submissions_updated', { detail: { resetAll: true } }));
  }

  return { success: true, epoch: newEpoch };
}

/**
 * Apply cloud state into localStorage caches so all modules stay in sync
 */
export function applyGlobalCloudStateToLocal(state: GlobalCloudState): void {
  if (!state) return;
  try {
    if (Array.isArray(state.institutions) && state.institutions.length > 0) {
      localStorage.setItem('study_os_institutions', JSON.stringify(state.institutions));
    }
    if (Array.isArray(state.deletedInstitutionIds)) {
      localStorage.setItem('study_os_deleted_institutions', JSON.stringify(state.deletedInstitutionIds));
    }
    if (Array.isArray(state.groups) && state.groups.length > 0) {
      localStorage.setItem('study_os_college_groups', JSON.stringify(state.groups));
      localStorage.setItem('study_os_groups_only_37v_v1', '1');
    }
    if (Array.isArray(state.deletedGroupIdentifiers)) {
      localStorage.setItem('study_os_deleted_group_identifiers', JSON.stringify(state.deletedGroupIdentifiers));
    }
    if (Array.isArray(state.teachers)) {
      localStorage.setItem('study_os_teachers', JSON.stringify(state.teachers));
    }
    if (Array.isArray(state.scheduleItems)) {
      localStorage.setItem('study_os_schedule_items', JSON.stringify(state.scheduleItems));
    }
    if (Array.isArray(state.customSubjects)) {
      localStorage.setItem('study_os_custom_subjects', JSON.stringify(state.customSubjects));
    }
    if (state.subjectOverrides && typeof state.subjectOverrides === 'object') {
      localStorage.setItem('study_os_subject_overrides', JSON.stringify(state.subjectOverrides));
    }
    if (state.customSubjectTopics && typeof state.customSubjectTopics === 'object') {
      Object.entries(state.customSubjectTopics).forEach(([subjId, topics]) => {
        if (Array.isArray(topics)) {
          localStorage.setItem(`study_os_subject_topics_${subjId}`, JSON.stringify(topics));
        }
      });
    }
    if (Array.isArray(state.deletedUserIdentifiers)) {
      localStorage.setItem('study_os_deleted_user_identifiers', JSON.stringify(state.deletedUserIdentifiers));
    }
    if (state.assignedRoles && typeof state.assignedRoles === 'object') {
      localStorage.setItem('study_os_user_assigned_roles', JSON.stringify(state.assignedRoles));
    }
    if (state.groupCheckpoints && typeof state.groupCheckpoints === 'object') {
      // Clear old checkpoints first so removed checkpoints don't linger
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith('study_os_group_checkpoint_')) {
          localStorage.removeItem(k);
        }
      }
      Object.entries(state.groupCheckpoints).forEach(([key, cp]) => {
        if (cp) {
          localStorage.setItem(`study_os_group_checkpoint_${key}`, JSON.stringify(cp));
        }
      });
    }
  } catch (e) {
    console.warn('Error applying cloud state to localStorage:', e);
  }
}

/**
 * Bootstrap global cloud state on app startup:
 * - Loads global config from Supabase
 * - Executes one-time global progress reset (syncV2ResetDone) if not yet performed
 * - Wipes local stale caches if progressResetEpoch increased
 * - Hydrates localStorage from cloud state
 */
export async function bootstrapCloudSync(): Promise<GlobalCloudState | null> {
  if (!isSupabaseConfigured()) return null;
  if (bootstrapPromise) return bootstrapPromise;

  bootstrapPromise = (async () => {
    try {
      const cloudState = await fetchGlobalCloudState();
      if (!cloudState) return null;

      // One-time clean reset after sync architecture fix
      if (!cloudState.syncV2ResetDone) {
        await resetAllUsersProgressInDb();
        const refreshed = await fetchGlobalCloudState();
        if (refreshed) {
          applyGlobalCloudStateToLocal(refreshed);
          return refreshed;
        }
        return cachedCloudState;
      }

      // Check if admin triggered a progress reset since this browser last synced
      const cloudEpoch = Number(cloudState.progressResetEpoch || 0);
      const localEpoch = Number(localStorage.getItem(LAST_RESET_EPOCH_KEY) || 0);
      if (cloudEpoch > 0 && cloudEpoch !== localEpoch) {
        wipeLocalProgressCaches(cloudEpoch);
      }

      applyGlobalCloudStateToLocal(cloudState);
      return cloudState;
    } finally {
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}

/**
 * Subscribe to Supabase Realtime updates across tables so changes on other devices propagate immediately
 */
export function subscribeToRealtimeSync(callbacks: {
  onGlobalStateChange?: () => void;
  onProgressChange?: () => void;
  onPracticalsChange?: () => void;
  onProfilesChange?: () => void;
}): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  const channel = client
    .channel('study-os-realtime-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'site_state' }, () => {
      callbacks.onGlobalStateChange?.();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'student_progress' }, () => {
      callbacks.onProgressChange?.();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'practical_submissions' }, (payload: any) => {
      const rowId = payload?.new?.id || payload?.old?.id;
      if (rowId === FALLBACK_SUBMISSION_STATE_ID) {
        callbacks.onGlobalStateChange?.();
      } else {
        callbacks.onPracticalsChange?.();
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
      callbacks.onProfilesChange?.();
    })
    .subscribe();

  return () => {
    try {
      client.removeChannel(channel);
    } catch {}
  };
}
