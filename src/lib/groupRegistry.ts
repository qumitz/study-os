import { CollegeGroup } from '../types';
import { availableGroups as defaultGroups } from '../data/mockData';
import { patchGlobalCloudState } from './cloudSync';

const GROUPS_STORAGE_KEY = 'study_os_college_groups';
const DELETED_GROUPS_STORAGE_KEY = 'study_os_deleted_group_identifiers';
const ONLY_37V_MIGRATION_KEY = 'study_os_groups_only_37v_v1';

/**
 * Get all deleted group identifiers (IDs and lowercase names)
 */
export function getDeletedGroupIdentifiers(): string[] {
  try {
    const saved = localStorage.getItem(DELETED_GROUPS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

/**
 * Mark a group identifier (ID and name) as permanently deleted
 */
export function markGroupAsDeleted(id: string, name?: string): void {
  try {
    const list = getDeletedGroupIdentifiers();
    const additions: string[] = [];
    if (id) additions.push(id.toLowerCase().trim());
    if (name) additions.push(name.toLowerCase().trim());
    const updated = Array.from(new Set([...list, ...additions]));
    localStorage.setItem(DELETED_GROUPS_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Failed to mark group as deleted', e);
  }
}

/**
 * Remove a group identifier from deleted list (when group is re-created)
 */
export function unmarkGroupAsDeleted(id: string, name?: string): void {
  try {
    const list = getDeletedGroupIdentifiers();
    const targets: string[] = [];
    if (id) targets.push(id.toLowerCase().trim());
    if (name) targets.push(name.toLowerCase().trim());
    const updated = list.filter(item => !targets.includes(item));
    localStorage.setItem(DELETED_GROUPS_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Failed to unmark group as deleted', e);
  }
}

/**
 * Check if a group has been deleted by an administrator
 */
export function isGroupDeleted(id?: string, name?: string): boolean {
  if (!id && !name) return false;
  const list = getDeletedGroupIdentifiers();
  if (id && list.includes(id.toLowerCase().trim())) return true;
  if (name && list.includes(name.toLowerCase().trim())) return true;
  return false;
}

/**
 * Returns all available college groups (default groups + custom created by admin)
 */
export function getAvailableGroups(): CollegeGroup[] {
  const baseGroup37v = defaultGroups.find(g => g.name === '37В' || g.id === '37v') || defaultGroups[0];

  try {
    const saved = localStorage.getItem(GROUPS_STORAGE_KEY);
    if (saved) {
      const parsed: CollegeGroup[] = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const migrated = localStorage.getItem(ONLY_37V_MIGRATION_KEY);
        let filtered = parsed.filter(g => {
          if (!g || !g.id) return false;
          if (g.name === '37В' || g.id === '37v' || g.id === 'grp-37v') return true;
          // One-time cleanup of legacy seeded 36В / 35В groups
          if (!migrated && (g.id === '36v' || g.id === '35v' || g.name === '36В' || g.name === '35В')) {
            return false;
          }
          return !isGroupDeleted(g.id, g.name);
        });

        // Ensure 37В is always present as the core group
        if (!filtered.some(g => g.name === '37В' || g.id === '37v')) {
          filtered.unshift(baseGroup37v);
        }

        if (!migrated) {
          // Ensure 37В uses valid subject IDs (network, mobile, cad instead of legacy aliases)
          filtered = filtered.map(g => {
            if (g.name === '37В' || g.id === '37v' || g.id === 'grp-37v') {
              const aliasMap: Record<string, string> = { stoi: 'network', rmp: 'mobile', sapr: 'cad' };
              const normalizedIds = Array.from(new Set((g.subjectIds || baseGroup37v.subjectIds).map(id => aliasMap[id] || id)));
              return { ...g, subjectIds: normalizedIds };
            }
            return g;
          });
          localStorage.setItem(ONLY_37V_MIGRATION_KEY, '1');
          localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(filtered));
        }

        return filtered;
      }
    }
  } catch (e) {
    console.error('Failed to parse college groups from localStorage', e);
  }

  // Initial load when no storage exists: only 37В
  const initial = defaultGroups.filter(g => g.name === '37В' || g.id === '37v' || g.id === 'grp-37v');

  try {
    localStorage.setItem(ONLY_37V_MIGRATION_KEY, '1');
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(initial));
  } catch {}

  return initial;
}

/**
 * Update an existing college group (course, specialty, subjectIds, etc.)
 */
export function updateCollegeGroup(groupId: string, patch: Partial<CollegeGroup>): CollegeGroup[] {
  const current = getAvailableGroups();
  const updated = current.map(g => {
    if (g.id !== groupId && g.name !== groupId) return g;
    return {
      ...g,
      ...patch,
      id: g.id,
      name: (g.id === '37v' || g.id === 'grp-37v' || g.name === '37В') ? '37В' : (patch.name || g.name)
    };
  });

  try {
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(updated));
    patchGlobalCloudState({ groups: updated }).catch(() => {});
  } catch (e) {
    console.error('Failed to update college group', e);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('study_os_groups_updated', {
      detail: { groupId, action: 'updated' }
    }));
  }

  return updated;
}

/**
 * Attach a newly created subject ID to target groups (defaults to 37В)
 */
export function attachSubjectToGroups(subjectId: string, groupNames: string[] = ['37В']): void {
  const current = getAvailableGroups();
  const normalizedTargets = groupNames.map(n => n.trim().toLowerCase());
  const updated = current.map(g => {
    if (!normalizedTargets.includes(g.name.trim().toLowerCase()) && !normalizedTargets.includes(g.id.toLowerCase())) {
      return g;
    }
    const existingIds = Array.isArray(g.subjectIds) ? g.subjectIds : [];
    if (existingIds.includes(subjectId)) return g;
    return { ...g, subjectIds: [...existingIds, subjectId] };
  });

  try {
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(updated));
    patchGlobalCloudState({ groups: updated }).catch(() => {});
  } catch (e) {
    console.error('Failed to attach subject to groups', e);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('study_os_groups_updated', {
      detail: { subjectId, action: 'subject_attached' }
    }));
  }
}

/**
 * Create and persist a new college group
 */
export function createCollegeGroup(group: CollegeGroup): CollegeGroup[] {
  const current = getAvailableGroups();
  const exists = current.some(
    g => g.id === group.id || g.name.toLowerCase().trim() === group.name.toLowerCase().trim()
  );
  if (exists) {
    throw new Error(`Группа с названием "${group.name}" уже существует.`);
  }

  // If this group was previously marked as deleted, restore it
  unmarkGroupAsDeleted(group.id, group.name);

  const updated = [...current, group];
  try {
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(updated));
    patchGlobalCloudState({
      groups: updated,
      deletedGroupIdentifiers: getDeletedGroupIdentifiers()
    }).catch(() => {});
  } catch (e) {
    console.error('Failed to save college group', e);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('study_os_groups_updated', { 
      detail: { group, action: 'created' } 
    }));
  }

  return updated;
}

/**
 * Delete a college group (default 37В cannot be deleted)
 */
export function deleteCollegeGroup(groupIdOrName: string): CollegeGroup[] {
  const current = getAvailableGroups();
  const target = current.find(
    g => g.id === groupIdOrName || g.name.toLowerCase().trim() === groupIdOrName.toLowerCase().trim()
  );

  if (!target) {
    return current;
  }

  // 37В is the protected base group and can NEVER be deleted
  if (target.id === '37v' || target.id === 'grp-37v' || target.name.trim() === '37В') {
    throw new Error('Базовую группу 37В удалить нельзя.');
  }

  // Mark group as permanently deleted
  markGroupAsDeleted(target.id, target.name);

  // Filter out ONLY this specific target group!
  const updated = current.filter(
    g => g.id !== target.id && g.name.toLowerCase().trim() !== target.name.toLowerCase().trim()
  );

  // Ensure base group 37В is always preserved
  const baseGroup37v = defaultGroups.find(g => g.name === '37В' || g.id === '37v') || defaultGroups[0];
  if (!updated.some(g => g.name === '37В' || g.id === '37v')) {
    updated.unshift(baseGroup37v);
  }

  try {
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(updated));
    patchGlobalCloudState({
      groups: updated,
      deletedGroupIdentifiers: getDeletedGroupIdentifiers()
    }).catch(() => {});
  } catch (e) {
    console.error('Failed to delete college group', e);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('study_os_groups_updated', { 
      detail: { groupId: target.id, groupName: target.name, action: 'deleted' } 
    }));
  }

  return updated;
}

/**
 * Helper to find group by ID or Name
 */
export function getGroupByName(nameOrId: string): CollegeGroup | undefined {
  const groups = getAvailableGroups();
  return groups.find(g => g.name.toLowerCase().trim() === nameOrId.toLowerCase().trim() || g.id === nameOrId);
}
