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

export async function fetchGlobalCloudState(): Promise<GlobalCloudState | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const {data, error} = await client.rpc('study_state');
  if (error || !data) return null;
  return data as GlobalCloudState;
}

export async function patchGlobalCloudState(patch: Partial<GlobalCloudState>): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const {error} = await client.rpc('study_patch', {patch});
  return !error;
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
  const {error} = client ? await client.rpc('study_reset',{epoch:newEpoch}) : {error:true};
  if (error) return {success:false,epoch:0,error:'Сброс не подтверждён сервером'};
  wipeLocalProgressCaches(newEpoch);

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

export async function bootstrapCloudSync(): Promise<GlobalCloudState | null> {
  return fetchGlobalCloudState();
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
