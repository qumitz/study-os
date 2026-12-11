import React, { useState, useEffect, useMemo } from 'react';
import { 
  Shield, 
  Users, 
  BookOpen, 
  Calendar, 
  Plus, 
  Trash2, 
  Search, 
  Filter, 
  Check, 
  X, 
  AlertTriangle, 
  Edit3, 
  GraduationCap, 
  Layers, 
  Database, 
  Save, 
  CheckCircle2, 
  Clock, 
  MapPin, 
  Mail, 
  Building, 
  Loader2,
  AlertCircle,
  FolderPlus,
  ShieldCheck,
  UserCheck,
  UserPlus,
  FileSpreadsheet,
  Sliders,
  RotateCcw,
  Building2,
  Lock,
  Unlock
} from 'lucide-react';
import { patchGlobalCloudState, resetAllUsersProgressInDb } from '../lib/cloudSync';
import { User, Subject, ScheduleItem, TeacherRecord, Topic, PracticalWork, CollegeGroup, UserRole, Institution } from '../types';
import { DEFAULT_INSTITUTION_ID } from '../data/mockData';
import { 
  isSupabaseConfigured, 
  fetchAllProfilesFromDb, 
  deleteProfileFromDb, 
  createTeacherProfileInDb,
  updateUserRoleInDb,
  updateUserGroupInDb,
  isSuperAdminEmail 
} from '../lib/supabase';
import { 
  getRegisteredStudentsForGroup, 
  removeStudentFromRegistry, 
  registerStudentInGroup,
  markUserAsDeleted,
  isUserDeleted,
  removeUserFromDeleted,
  saveUserRole,
  getUserAssignedRole
} from '../lib/studentRegistry';
import {
  getAvailableGroups,
  createCollegeGroup,
  deleteCollegeGroup,
  updateCollegeGroup,
  getAvailableInstitutions,
  createInstitution,
  updateInstitution,
  deleteInstitution,
  getInstitutionById
} from '../lib/groupRegistry';
import { AdminSubjectContentManager } from './AdminSubjectContentManager';
import { TeacherDashboard } from './TeacherDashboard';

interface AdminPanelProps {
  currentUser: User;
  allSubjects: Subject[];
  onAddSubject: (subject: Subject, targetGroups?: string[]) => void;
  onUpdateSubject?: (subjectId: string, patch: Partial<Subject>) => void;
  onSaveSubjectTopics?: (subjectId: string, topics: Topic[]) => void;
  onResetSubject?: (subjectId: string) => void;
  subjectOverrides?: Record<string, Partial<Subject>>;
  customSubjectTopics?: Record<string, Topic[]>;
  onDeleteSubject: (subjectId: string) => void;
  scheduleItems: ScheduleItem[];
  onUpdateSchedule: (items: ScheduleItem[]) => void;
  onSwitchTab?: (tab: string) => void;
}

const DEFAULT_TEACHERS: TeacherRecord[] = [];

export function getSavedTeachers(): TeacherRecord[] {
  const saved = localStorage.getItem('study_os_teachers');
  if (saved !== null) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed.filter(t => !isUserDeleted(t.id, t.email));
      }
    } catch (e) {
      console.error(e);
    }
  }
  // Initial seed on very first run: only include default teachers that have not been deleted
  const initial = DEFAULT_TEACHERS.filter(t => !isUserDeleted(t.id, t.email));
  localStorage.setItem('study_os_teachers', JSON.stringify(initial));
  return initial;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUser,
  allSubjects,
  onAddSubject,
  onUpdateSubject,
  onSaveSubjectTopics,
  onResetSubject,
  subjectOverrides = {},
  customSubjectTopics = {},
  onDeleteSubject,
  scheduleItems,
  onUpdateSchedule,
  onSwitchTab
}) => {
  const [activeTab, setActiveTab] = useState<'institutions' | 'groups' | 'users' | 'subjects' | 'teachers' | 'schedule' | 'journal'>('institutions');
  const [selectedInstitutionScope, setSelectedInstitutionScope] = useState<'all' | string>('all');
  const hasSupabase = isSupabaseConfigured();

  // Notification message
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  /* =========================================================================
     INSTITUTIONS STATE & HANDLERS
     ========================================================================= */
  const [institutionsList, setInstitutionsList] = useState<Institution[]>(() => getAvailableInstitutions());
  const [isAddInstModalOpen, setIsAddInstModalOpen] = useState(false);
  const [editingInst, setEditingInst] = useState<Institution | null>(null);
  const [instToDelete, setInstToDelete] = useState<Institution | null>(null);
  const [newInstName, setNewInstName] = useState('');
  const [newInstShortName, setNewInstShortName] = useState('');
  const [newInstCity, setNewInstCity] = useState('');
  const [newInstDescription, setNewInstDescription] = useState('');

  const openCreateInstModal = () => {
    setEditingInst(null);
    setNewInstName('');
    setNewInstShortName('');
    setNewInstCity('');
    setNewInstDescription('');
    setIsAddInstModalOpen(true);
  };

  const openEditInstModal = (inst: Institution) => {
    setEditingInst(inst);
    setNewInstName(inst.name);
    setNewInstShortName(inst.shortName || '');
    setNewInstCity(inst.city || '');
    setNewInstDescription(inst.description || '');
    setIsAddInstModalOpen(true);
  };

  const handleSaveInstitution = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInstName.trim()) {
      showToast('Введите название учебного заведения', 'error');
      return;
    }

    try {
      if (editingInst) {
        const updated = updateInstitution(editingInst.id, {
          name: newInstName.trim(),
          shortName: newInstShortName.trim() || newInstName.trim(),
          city: newInstCity.trim(),
          description: newInstDescription.trim()
        });
        setInstitutionsList(updated);
        showToast(`Учреждение «${newInstName.trim()}» обновлено!`, 'success');
      } else {
        const newInst: Institution = {
          id: `inst-${Date.now()}`,
          name: newInstName.trim(),
          shortName: newInstShortName.trim() || newInstName.trim(),
          city: newInstCity.trim(),
          description: newInstDescription.trim()
        };
        const updated = createInstitution(newInst);
        setInstitutionsList(updated);
        showToast(`Учреждение «${newInst.name}» добавлено!`, 'success');
      }
      setIsAddInstModalOpen(false);
      setEditingInst(null);
    } catch (err: any) {
      showToast(err.message || 'Ошибка сохранения учреждения', 'error');
    }
  };

  const handleConfirmDeleteInstitution = () => {
    if (!instToDelete) return;
    try {
      const name = instToDelete.name;
      const updated = deleteInstitution(instToDelete.id);
      setInstitutionsList(updated);
      setCollegeGroups(getAvailableGroups());
      if (selectedInstitutionScope === instToDelete.id) {
        setSelectedInstitutionScope('all');
      }
      setInstToDelete(null);
      showToast(`Учреждение «${name}» удалено. Его группы перенесены в базовый колледж.`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Нельзя удалить базовое учреждение', 'error');
    }
  };

  /* =========================================================================
     COLLEGE GROUPS STATE & HANDLERS
     ========================================================================= */
  const [collegeGroups, setCollegeGroups] = useState<CollegeGroup[]>(() => {
    return getAvailableGroups();
  });
  const [isAddGroupModalOpen, setIsAddGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<CollegeGroup | null>(null);
  const [groupToDelete, setGroupToDelete] = useState<CollegeGroup | null>(null);

  // Group Form (Create / Edit)
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCourse, setNewGroupCourse] = useState<number>(3);
  const [newGroupSpecialty, setNewGroupSpecialty] = useState('ПОИТ — Программное обеспечение информационных технологий');
  const [newGroupInstitutionId, setNewGroupInstitutionId] = useState<string>(DEFAULT_INSTITUTION_ID);
  const [newGroupPassword, setNewGroupPassword] = useState<string>('');
  const [newGroupSelectedSubjs, setNewGroupSelectedSubjs] = useState<string[]>(allSubjects.map(s => s.id));

  const openCreateGroupModal = (preselectedInstitutionId?: string) => {
    setEditingGroup(null);
    setNewGroupName('');
    setNewGroupCourse(3);
    setNewGroupSpecialty('ПОИТ — Программное обеспечение информационных технологий');
    setNewGroupInstitutionId(
      typeof preselectedInstitutionId === 'string' && preselectedInstitutionId
        ? preselectedInstitutionId
        : (selectedInstitutionScope !== 'all' ? selectedInstitutionScope : DEFAULT_INSTITUTION_ID)
    );
    setNewGroupPassword('');
    setNewGroupSelectedSubjs(allSubjects.map(s => s.id));
    setIsAddGroupModalOpen(true);
  };

  const openEditGroupModal = (group: CollegeGroup) => {
    setEditingGroup(group);
    setNewGroupName(group.name);
    setNewGroupCourse(group.course);
    setNewGroupSpecialty(group.specialty || '');
    setNewGroupInstitutionId(group.institutionId || DEFAULT_INSTITUTION_ID);
    setNewGroupPassword(group.accessPassword || '');
    setNewGroupSelectedSubjs(group.subjectIds && group.subjectIds.length > 0 ? group.subjectIds : allSubjects.map(s => s.id));
    setIsAddGroupModalOpen(true);
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) {
      showToast('Введите название группы', 'error');
      return;
    }

    const cleanPassword = newGroupPassword.trim();

    try {
      if (editingGroup) {
        const updated = updateCollegeGroup(editingGroup.id, {
          name: newGroupName.trim().toUpperCase(),
          course: newGroupCourse,
          specialty: newGroupSpecialty.trim(),
          institutionId: newGroupInstitutionId || DEFAULT_INSTITUTION_ID,
          accessPassword: cleanPassword || undefined,
          subjectIds: newGroupSelectedSubjs
        });
        setCollegeGroups(updated);
        showToast(`Настройки группы ${editingGroup.name} обновлены!`, 'success');
      } else {
        const newGroup: CollegeGroup = {
          id: `grp-${Date.now()}`,
          name: newGroupName.trim().toUpperCase(),
          course: newGroupCourse,
          specialty: newGroupSpecialty.trim(),
          institutionId: newGroupInstitutionId || DEFAULT_INSTITUTION_ID,
          accessPassword: cleanPassword || undefined,
          subjectIds: newGroupSelectedSubjs
        };

        const updated = createCollegeGroup(newGroup);
        setCollegeGroups(updated);
        showToast(`Группа ${newGroup.name} успешно создана!`, 'success');
      }
      setIsAddGroupModalOpen(false);
      setEditingGroup(null);
      setNewGroupName('');
      setNewGroupCourse(3);
      setNewGroupPassword('');
    } catch (err: any) {
      showToast(err.message || 'Ошибка сохранения группы', 'error');
    }
  };

  const handleConfirmDeleteGroup = async () => {
    if (!groupToDelete) return;
    try {
      const deletedName = groupToDelete.name;
      const updated = deleteCollegeGroup(groupToDelete.id);
      setCollegeGroups(updated);

      // Reassign any students belonging to this group to base group '37В'
      const affectedUsers = usersList.filter(u => u.group === deletedName);
      if (affectedUsers.length > 0) {
        for (const u of affectedUsers) {
          await handleUserGroupChange(u, '37В');
        }
      }

      showToast(`Группа ${deletedName} удалена`, 'success');
      setGroupToDelete(null);
    } catch (err: any) {
      showToast(err.message || 'Ошибка удаления группы', 'error');
    }
  };

  /* =========================================================================
     1. USERS MANAGEMENT (STUDENTS & TEACHERS) WITH 1-CLICK DELETE & ROLE PROMOTION
     ========================================================================= */
  const [usersList, setUsersList] = useState<User[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(true);
  const [userSearchQuery, setUserSearchQuery] = useState<string>('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'student' | 'teacher' | 'admin'>('all');
  
  // User to be deleted (confirmation modal state)
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState<boolean>(false);

  // Manual Add User modal state
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState<boolean>(false);
  const [manualUserName, setManualUserName] = useState<string>('');
  const [manualUserEmail, setManualUserEmail] = useState<string>('');
  const [manualUserRole, setManualUserRole] = useState<UserRole>('student');
  const [manualUserGroup, setManualUserGroup] = useState<string>('37В');

  const handleAddManualUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualUserName.trim();
    if (!trimmed) {
      showToast('Укажите ФИО участника', 'error');
      return;
    }
    const id = `usr-manual-${Date.now()}`;
    const email = manualUserEmail.trim() || `${id}@lidacollege.by`;
    const grpObj = collegeGroups.find(g => g.name === manualUserGroup) || collegeGroups[0];
    const newUser: User = {
      id,
      name: trimmed,
      email,
      role: manualUserRole,
      group: manualUserRole === 'teacher' ? 'Все группы' : (grpObj?.name || '37В'),
      course: manualUserRole === 'teacher' ? 0 : (grpObj?.course || 3)
    };
    removeUserFromDeleted(id, email);
    saveUserRole(id, manualUserRole, email);
    if (manualUserRole === 'student') {
      registerStudentInGroup(newUser);
    } else if (manualUserRole === 'teacher') {
      const currentTeachers = getSavedTeachers();
      const tRec: TeacherRecord = {
        id,
        name: newUser.name,
        email: newUser.email,
        department: 'ЦК программного обеспечения',
        subjects: []
      };
      const updatedTeachers = [...currentTeachers, tRec];
      setTeachersList(updatedTeachers);
      localStorage.setItem('study_os_teachers', JSON.stringify(updatedTeachers));
      if (hasSupabase) {
        await createTeacherProfileInDb({ id, name: newUser.name, email: newUser.email, group: '37В', course: 3 });
      }
    }
    setUsersList(prev => [newUser, ...prev]);
    setManualUserName('');
    setManualUserEmail('');
    setIsAddUserModalOpen(false);
    showToast(`Участник ${newUser.name} добавлен!`, 'success');
  };

  // Load all users from Supabase and local registry across all groups
  const loadUsers = async () => {
    setIsLoadingUsers(true);
    try {
      const mergedMap = new Map<string, User>();

      // 1. Load local students for all available groups
      const groups = getAvailableGroups();
      groups.forEach(g => {
        const localStudents = getRegisteredStudentsForGroup(g.name);
        localStudents.forEach(s => {
          if (isUserDeleted(s.studentId, s.studentId)) return;
          const assignedRole = getUserAssignedRole(s.studentId, s.studentId);
          mergedMap.set(s.studentId, {
            id: s.studentId,
            name: s.studentName,
            email: s.studentId.includes('@') ? s.studentId : `${s.studentId}@student.lidacollege.by`,
            role: assignedRole || 'student',
            group: s.group || g.name,
            course: g.course || 3
          });
        });
      });

      // 2. Load teachers from local storage (or initial defaults if not yet initialized)
      const currentTeachers = getSavedTeachers();
      currentTeachers.forEach(t => {
        if (!isUserDeleted(t.id, t.email)) {
          const assignedRole = getUserAssignedRole(t.id, t.email);
          mergedMap.set(t.id, {
            id: t.id,
            name: t.name,
            email: t.email,
            role: assignedRole || 'teacher',
            group: '37В',
            course: 3
          });
        }
      });

      // 3. Load from Supabase cloud database if configured
      if (hasSupabase) {
        const cloudProfiles = await fetchAllProfilesFromDb();
        cloudProfiles.forEach(p => {
          if (!isUserDeleted(p.id, p.email)) {
            const assignedRole = getUserAssignedRole(p.id, p.email);
            mergedMap.set(p.id, {
              ...p,
              role: assignedRole || p.role
            });
          }
        });
      }

      // Always ensure current user is present
      if (currentUser?.id && !isUserDeleted(currentUser.id, currentUser.email)) {
        const assignedRole = getUserAssignedRole(currentUser.id, currentUser.email);
        mergedMap.set(currentUser.id, {
          ...currentUser,
          role: assignedRole || currentUser.role
        });
      }

      setUsersList(Array.from(mergedMap.values()));
    } catch (err) {
      console.error('Error loading users:', err);
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const handleRoleChange = async (targetUser: User, newRole: UserRole) => {
    // 1. Update in local users state
    setUsersList(prev => prev.map(u => u.id === targetUser.id ? { ...u, role: newRole } : u));

    // 2. Persist in assigned roles storage (both by id and email)
    saveUserRole(targetUser.id, newRole, targetUser.email);

    // 3. If it's the active currentUser, sync localStorage
    if (targetUser.id === currentUser.id || (currentUser.email && targetUser.email?.toLowerCase() === currentUser.email.toLowerCase())) {
      const updatedUser = { ...currentUser, role: newRole };
      localStorage.setItem('study_os_user', JSON.stringify(updatedUser));
    }

    // 4. Update in Supabase
    if (hasSupabase && !targetUser.id.startsWith('usr-guest-')) {
      const res = await updateUserRoleInDb(targetUser.id, newRole, targetUser.email);
      if (!res.success && res.error) {
        console.warn('Supabase role update warning:', res.error);
      }
    }

    const roleName = newRole === 'admin' ? 'Администратор' : newRole === 'teacher' ? 'Преподаватель' : 'Студент';
    showToast(`Пользователю ${targetUser.name} назначена роль: ${roleName}`, 'success');
  };

  const handleUserGroupChange = async (targetUser: User, newGroup: string) => {
    const matchedGroup = collegeGroups.find(g => g.name === newGroup);
    const newCourse = matchedGroup?.course || targetUser.course || 3;

    // 1. Update in local users state
    setUsersList(prev => prev.map(u => u.id === targetUser.id ? { ...u, group: newGroup, course: newCourse } : u));

    // 2. If self, update in localStorage
    if (targetUser.id === currentUser.id || (currentUser.email && targetUser.email?.toLowerCase() === currentUser.email.toLowerCase())) {
      const updatedUser = { ...currentUser, group: newGroup, course: newCourse };
      localStorage.setItem('study_os_user', JSON.stringify(updatedUser));
    }

    // 3. Update student registry if student
    if (targetUser.role === 'student') {
      removeStudentFromRegistry(targetUser.id, targetUser.group || '37В');
      registerStudentInGroup({ ...targetUser, group: newGroup, course: newCourse });
    }

    // 4. Update in Supabase
    if (hasSupabase && !targetUser.id.startsWith('usr-guest-')) {
      const res = await updateUserGroupInDb(targetUser.id, newGroup, newCourse, targetUser.email);
      if (!res.success && res.error) {
        showToast(`Ошибка смены группы в БД: ${res.error}`, 'error');
        return;
      }
    }

    showToast(`Участник ${targetUser.name} переведён в группу ${newGroup}`, 'success');
  };

  useEffect(() => {
    loadUsers();
  }, [hasSupabase]);

  useEffect(() => {
    const handleGroupsUpdated = () => {
      setInstitutionsList(getAvailableInstitutions());
      setCollegeGroups(getAvailableGroups());
    };
    const handleGlobalOrProfilesUpdated = () => {
      setInstitutionsList(getAvailableInstitutions());
      setCollegeGroups(getAvailableGroups());
      setTeachersList(getSavedTeachers());
      loadUsers();
    };
    window.addEventListener('study_os_groups_updated', handleGroupsUpdated);
    window.addEventListener('study_os_global_state_updated', handleGlobalOrProfilesUpdated);
    window.addEventListener('study_os_profiles_updated', handleGlobalOrProfilesUpdated);
    return () => {
      window.removeEventListener('study_os_groups_updated', handleGroupsUpdated);
      window.removeEventListener('study_os_global_state_updated', handleGlobalOrProfilesUpdated);
      window.removeEventListener('study_os_profiles_updated', handleGlobalOrProfilesUpdated);
    };
  }, []);

  const scopedCollegeGroups = useMemo(() => {
    if (selectedInstitutionScope === 'all') return collegeGroups;
    return collegeGroups.filter(g => (g.institutionId || DEFAULT_INSTITUTION_ID) === selectedInstitutionScope);
  }, [collegeGroups, selectedInstitutionScope]);

  const scopeGroupNames = useMemo(() => {
    if (selectedInstitutionScope === 'all') return null;
    return new Set(scopedCollegeGroups.map(g => g.name));
  }, [selectedInstitutionScope, scopedCollegeGroups]);

  // Filtered users list
  const filteredUsers = useMemo(() => {
    return usersList.filter(u => {
      const matchesScope =
        selectedInstitutionScope === 'all' ||
        u.institutionId === selectedInstitutionScope ||
        Boolean(u.group && scopeGroupNames?.has(u.group));
      const matchesSearch = 
        u.name.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
        (u.group && u.group.toLowerCase().includes(userSearchQuery.toLowerCase()));
      const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
      return matchesScope && matchesSearch && matchesRole;
    });
  }, [usersList, userSearchQuery, userRoleFilter, selectedInstitutionScope, scopeGroupNames]);

  // Handle User Deletion (From Supabase Cloud & Local Storage)
  const handleConfirmDeleteUser = async () => {
    if (!userToDelete) return;
    setIsDeletingUser(true);

    try {
      // 1. Mark user as permanently deleted in local registry
      markUserAsDeleted(userToDelete.id, userToDelete.email);

      // 2. Delete from Supabase cloud database if real remote user
      if (hasSupabase && !userToDelete.id.startsWith('local-')) {
        const res = await deleteProfileFromDb(userToDelete.id, userToDelete.email);
        if (!res.success && res.error) {
          console.warn('Supabase delete returned warning:', res.error);
        }
      }

      // 3. Delete from local students registry
      removeStudentFromRegistry(userToDelete.id, userToDelete.group || '37В');

      // 4. Delete from local teachers list if teacher
      if (userToDelete.role === 'teacher') {
        const currentTeachers = getSavedTeachers();
        const updated = currentTeachers.filter(t => t.id !== userToDelete.id && t.email !== userToDelete.email);
        localStorage.setItem('study_os_teachers', JSON.stringify(updated));
        setTeachersList(updated);
      }

      // 5. Update UI state
      setUsersList(prev => prev.filter(u => u.id !== userToDelete.id));
      showToast(`Пользователь ${userToDelete.name} удалён из системы и базы данных`, 'success');
      setUserToDelete(null);
    } catch (err: any) {
      console.error('Delete error:', err);
      showToast(`Ошибка удаления: ${err.message || 'Сбой сети'}`, 'error');
    } finally {
      setIsDeletingUser(false);
    }
  };

  /* =========================================================================
     2. SUBJECTS MANAGEMENT (ADD / EDIT / CONTENT CONSTRUCTOR / DELETE)
     ========================================================================= */
  const [isAddSubjectModalOpen, setIsAddSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [managingSubjectId, setManagingSubjectId] = useState<string | null>(null);
  const [subjectToDelete, setSubjectToDelete] = useState<Subject | null>(null);

  // Subject form fields (used for both Add & Edit)
  const [newSubjTitle, setNewSubjTitle] = useState('');
  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjShortTitle, setNewSubjShortTitle] = useState('');
  const [newSubjTeacher, setNewSubjTeacher] = useState('Селедцов Александр Игоревич');
  const [newSubjTotalHours, setNewSubjTotalHours] = useState(72);
  const [newSubjTheoryHours, setNewSubjTheoryHours] = useState(36);
  const [newSubjPracticeHours, setNewSubjPracticeHours] = useState(36);
  const [newSubjDescription, setNewSubjDescription] = useState('');
  const [newSubjDepartment, setNewSubjDepartment] = useState('Лидский колледж УО «ГрГУ им. Янки Купалы»');
  const [newSubjIntroTopic, setNewSubjIntroTopic] = useState('Введение в дисциплину, цели и задачи курса');
  const [newSubjTargetGroups, setNewSubjTargetGroups] = useState<string[]>(['37В']);

  const managingSubject = useMemo(
    () => (managingSubjectId ? allSubjects.find(s => s.id === managingSubjectId) || null : null),
    [managingSubjectId, allSubjects]
  );

  const openAddSubjectModal = () => {
    setEditingSubject(null);
    setNewSubjTitle('');
    setNewSubjCode('');
    setNewSubjShortTitle('');
    setNewSubjTeacher('Селедцов Александр Игоревич');
    setNewSubjTotalHours(72);
    setNewSubjTheoryHours(36);
    setNewSubjPracticeHours(36);
    setNewSubjDescription('');
    setNewSubjDepartment('Лидский колледж УО «ГрГУ им. Янки Купалы»');
    setNewSubjIntroTopic('Введение в дисциплину, цели и задачи курса');
    setNewSubjTargetGroups(['37В']);
    setIsAddSubjectModalOpen(true);
  };

  const openEditSubjectModal = (subj: Subject) => {
    setEditingSubject(subj);
    setNewSubjTitle(subj.title);
    setNewSubjCode(subj.code);
    setNewSubjShortTitle(subj.shortTitle || '');
    setNewSubjTeacher(subj.teacher);
    setNewSubjTotalHours(subj.totalHours);
    setNewSubjTheoryHours(subj.theoryHours);
    setNewSubjPracticeHours(subj.practiceHours);
    setNewSubjDescription(subj.subtitle || '');
    setNewSubjDepartment(subj.department || '');
    setIsAddSubjectModalOpen(true);
  };

  const handleCreateSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjTitle.trim() || !newSubjCode.trim()) {
      showToast('Укажите название и код дисциплины', 'error');
      return;
    }

    if (editingSubject && onUpdateSubject) {
      onUpdateSubject(editingSubject.id, {
        title: newSubjTitle.trim(),
        shortTitle: newSubjShortTitle.trim() || newSubjCode.trim(),
        code: newSubjCode.trim(),
        subtitle: newSubjDescription.trim() || editingSubject.subtitle,
        department: newSubjDepartment.trim() || editingSubject.department,
        teacher: newSubjTeacher.trim(),
        totalHours: Number(newSubjTotalHours) || 0,
        theoryHours: Number(newSubjTheoryHours) || 0,
        practiceHours: Number(newSubjPracticeHours) || 0
      });
      showToast(`Дисциплина «${newSubjTitle.trim()}» обновлена!`, 'success');
      setIsAddSubjectModalOpen(false);
      setEditingSubject(null);
      return;
    }

    const uniqueId = `custom-subj-${Date.now()}`;
    const firstTopicId = `${uniqueId}-t1`;

    const initialTopic: Topic = {
      id: firstTopicId,
      code: '1.1',
      title: newSubjIntroTopic.trim() || 'Введение в дисциплину',
      hours: 2,
      sectionId: 'sec-1',
      shortDescription: `Базовые понятия, терминология и предмет изучения дисциплины «${newSubjTitle.trim()}».`,
      synopsis: {
        summary: `Обзор целей, задач, структуры и ключевых стандартов дисциплины «${newSubjTitle.trim()}».`,
        keyPoints: [
          'Цели и задачи изучения дисциплины в колледже',
          'Нормативная и методическая база',
          'Основные понятия, архитектурные принципы и терминологический аппарат',
          'Связь с другими специальными предметами специальности'
        ],
        content: `# Тема 1.1 ${newSubjIntroTopic.trim() || 'Введение в дисциплину'}\n\n## 1. Назначение и цели изучения дисциплины\n\nДисциплина **«${newSubjTitle.trim()}»** входит в цикл специальных дисциплин подготовки специалистов среднего специального образования.\n\n### Задачи изучения дисциплины:\n- Формирование фундаментальных теоретических знаний в предметной области;\n- Освоение практических навыков настройки, проектирования и эксплуатации профильных аппаратных и программных средств;\n- Изучение действующих стандартов Республики Беларусь и международных регламентов (ISO, IEEE, ГОСТ).\n\n## 2. Основные разделы и компетенции\n\nВ процессе освоения курса учащиеся изучают теоретические лекции, выполняют лабораторно-практические работы и проходят контрольное тестирование по каждому тематическому разделу.`
      },
      test: {
        id: `test-${firstTopicId}`,
        title: `Тест по теме 1.1: ${newSubjIntroTopic.trim() || 'Введение'}`,
        durationMinutes: 15,
        maxScore: 10,
        questions: [
          {
            id: `q-${firstTopicId}-1`,
            question: `Какова основная цель изучения дисциплины «${newSubjTitle.trim()}»?`,
            options: [
              'Освоение профессиональных теоретических знаний и прикладных навыков в соответствии с учебной программой',
              'Только подготовка к сдаче экзаменационной сессии',
              'Изучение исключительно истории развития вычислительной техники',
              'Свободное времяпрепровождение в компьютерном классе'
            ],
            correctIndex: 0,
            explanation: 'Основная цель — формирование профессиональных компетенций и практических навыков согласно образовательному стандарту.'
          },
          {
            id: `q-${firstTopicId}-2`,
            question: 'Какое соотношение теоретических и практических занятий предусмотрено рабочей программой?',
            options: [
              `Теория: ${newSubjTheoryHours} ч., Практика: ${newSubjPracticeHours} ч.`,
              'Только 100% теория',
              'Практические занятия не предусмотрены',
              'Свободное распределение без стандартов'
            ],
            correctIndex: 0,
            explanation: `Согласно утвержденной учебной программе объем составляет: теория — ${newSubjTheoryHours} ч., практика — ${newSubjPracticeHours} ч.`
          }
        ]
      },
      prerequisites: [],
      position: { x: 300, y: 120 }
    };

    const initialPracticals: PracticalWork[] = [
      {
        id: 1,
        number: 1,
        workType: 'practical',
        title: `Практическая работа №1: Базовое конфигурирование и изучение инструментария курса «${newSubjTitle.trim()}»`,
        hours: 4,
        goals: 'Ознакомиться с инструментальной средой, настроить рабочее место и выполнить базовые расчеты.',
        tasks: [
          'Подготовить рабочую станцию к лабораторному практикуму',
          'Выполнить практические задания по методическому руководству',
          'Оформить отчет в соответствии со стандартами колледжа'
        ],
        sampleReport: 'Отчет оформляется в электронном виде с титульным листом, схемами и выводами.'
      }
    ];

    const newSubject: Subject = {
      id: uniqueId,
      title: newSubjTitle.trim(),
      shortTitle: newSubjShortTitle.trim() || newSubjCode.trim(),
      code: newSubjCode.trim(),
      subtitle: newSubjDescription.trim() || `Учебная дисциплина • Лидский колледж`,
      department: newSubjDepartment.trim() || 'ЦК программного обеспечения и информационных технологий',
      teacher: newSubjTeacher.trim(),
      group: newSubjTargetGroups[0] || '37В',
      course: 3,
      totalHours: Number(newSubjTotalHours) || 72,
      theoryHours: Number(newSubjTheoryHours) || 36,
      practiceHours: Number(newSubjPracticeHours) || 36,
      sections: [
        {
          id: 'sec-1',
          romanNum: 'I',
          title: 'Основы и базовые принципы дисциплины',
          hours: 12,
          practiceHours: 6,
          topicIds: [firstTopicId]
        }
      ],
      topics: [initialTopic],
      practicalWorks: initialPracticals
    };

    onAddSubject(newSubject, newSubjTargetGroups.length > 0 ? newSubjTargetGroups : ['37В']);
    setCollegeGroups(getAvailableGroups());
    showToast(`Предмет «${newSubject.title}» успешно добавлен в систему!`, 'success');
    setIsAddSubjectModalOpen(false);
    
    // Reset form
    setNewSubjTitle('');
    setNewSubjCode('');
    setNewSubjShortTitle('');
    setNewSubjDescription('');
  };

  const handleConfirmDeleteSubject = () => {
    if (!subjectToDelete) return;
    onDeleteSubject(subjectToDelete.id);
    showToast(`Предмет «${subjectToDelete.title}» удалён`, 'success');
    setSubjectToDelete(null);
  };

  /* =========================================================================
     3. TEACHERS MANAGEMENT (ADD / EDIT / DELETE)
     ========================================================================= */
  const [teachersList, setTeachersList] = useState<TeacherRecord[]>(() => {
    return getSavedTeachers();
  });

  const [isAddTeacherModalOpen, setIsAddTeacherModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<TeacherRecord | null>(null);
  const [teacherToDelete, setTeacherToDelete] = useState<TeacherRecord | null>(null);

  // Teacher form fields
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newTeacherEmail, setNewTeacherEmail] = useState('');
  const [newTeacherDept, setNewTeacherDept] = useState('ЦК программного обеспечения');
  const [newTeacherRoom, setNewTeacherRoom] = useState('Ауд. 312');
  const [newTeacherSelectedSubjs, setNewTeacherSelectedSubjs] = useState<string[]>([]);

  const openAddTeacherModal = () => {
    setEditingTeacher(null);
    setNewTeacherName('');
    setNewTeacherEmail('');
    setNewTeacherDept('ЦК программного обеспечения');
    setNewTeacherRoom('Ауд. 312');
    setNewTeacherSelectedSubjs([]);
    setIsAddTeacherModalOpen(true);
  };

  const openEditTeacherModal = (teacher: TeacherRecord) => {
    setEditingTeacher(teacher);
    setNewTeacherName(teacher.name);
    setNewTeacherEmail(teacher.email);
    setNewTeacherDept(teacher.department || '');
    setNewTeacherRoom(teacher.room || '');
    setNewTeacherSelectedSubjs(teacher.subjects || []);
    setIsAddTeacherModalOpen(true);
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeacherName.trim()) {
      showToast('Укажите ФИО преподавателя', 'error');
      return;
    }

    const teacherId = editingTeacher?.id || `tch-${Date.now()}`;
    const email = newTeacherEmail.trim() || `${newTeacherName.toLowerCase().replace(/\s+/g, '.')}@lidacollege.by`;

    // Unmark in case they were previously deleted
    removeUserFromDeleted(teacherId, email);

    const savedTeacher: TeacherRecord = {
      id: teacherId,
      name: newTeacherName.trim(),
      email: email,
      department: newTeacherDept.trim(),
      room: newTeacherRoom.trim(),
      subjects: newTeacherSelectedSubjs
    };

    // Save locally + sync to cloud
    const currentTeachers = getSavedTeachers();
    const updated = editingTeacher
      ? currentTeachers.map(t => (t.id === editingTeacher.id ? savedTeacher : t))
      : [...currentTeachers.filter(t => t.id !== teacherId && t.email !== email), savedTeacher];
    setTeachersList(updated);
    localStorage.setItem('study_os_teachers', JSON.stringify(updated));
    patchGlobalCloudState({ teachers: updated }).catch(() => {});

    // Save to Supabase
    if (hasSupabase) {
      await createTeacherProfileInDb({
        id: teacherId,
        name: savedTeacher.name,
        email: savedTeacher.email,
        group: '37В',
        course: 3
      });
    }

    // Refresh users list as well
    loadUsers();

    showToast(
      editingTeacher
        ? `Данные преподавателя ${savedTeacher.name} обновлены!`
        : `Преподаватель ${savedTeacher.name} успешно зарегистрирован!`,
      'success'
    );
    setIsAddTeacherModalOpen(false);
    setEditingTeacher(null);
    setNewTeacherName('');
    setNewTeacherEmail('');
    setNewTeacherSelectedSubjs([]);
  };

  const handleConfirmDeleteTeacher = async () => {
    if (!teacherToDelete) return;
    markUserAsDeleted(teacherToDelete.id, teacherToDelete.email);
    const updated = teachersList.filter(t => t.id !== teacherToDelete.id && t.email !== teacherToDelete.email);
    setTeachersList(updated);
    localStorage.setItem('study_os_teachers', JSON.stringify(updated));
    patchGlobalCloudState({ teachers: updated }).catch(() => {});

    // Also delete user profile if exists in Supabase
    if (hasSupabase) {
      await deleteProfileFromDb(teacherToDelete.id, teacherToDelete.email);
    }

    loadUsers();
    showToast(`Преподаватель ${teacherToDelete.name} удалён`, 'success');
    setTeacherToDelete(null);
  };

  /* =========================================================================
     4. SCHEDULE MANAGEMENT (ADD / EDIT / CLEAR / DELETE)
     ========================================================================= */
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);
  const [isAddPairModalOpen, setIsAddPairModalOpen] = useState(false);
  const [editingPairId, setEditingPairId] = useState<string | null>(null);

  // Schedule pair fields
  const [pairDay, setPairDay] = useState<number>(0);
  const [pairTime, setPairTime] = useState<string>('08:30 - 10:00');
  const [pairSubject, setPairSubject] = useState<string>(allSubjects[0]?.title || 'Основы информационной безопасности');
  const [pairRoom, setPairRoom] = useState<string>('Ауд. 312');
  const [pairTeacher, setPairTeacher] = useState<string>('Селедцов Александр Игоревич');
  const [pairType, setPairType] = useState<string>('Лекция');
  const [pairGroup, setPairGroup] = useState<string>('37В');
  const [pairNotes, setPairNotes] = useState<string>('');

  const DAYS = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
  const TIME_SLOTS = [
    '08:30 - 10:00',
    '10:15 - 11:45',
    '12:00 - 13:30',
    '14:00 - 15:30',
    '15:45 - 17:15'
  ];

  const openAddPairModal = (dayIdx: number) => {
    setEditingPairId(null);
    setPairDay(dayIdx);
    setPairTime('08:30 - 10:00');
    setPairSubject(allSubjects[0]?.title || 'Основы информационной безопасности');
    setPairRoom('Ауд. 312');
    setPairTeacher(teachersList[0]?.name || 'Селедцов Александр Игоревич');
    setPairType('Лекция');
    setPairGroup(scopedCollegeGroups[0]?.name || collegeGroups[0]?.name || '37В');
    setPairNotes('');
    setIsAddPairModalOpen(true);
  };

  const openEditPairModal = (pair: ScheduleItem) => {
    setEditingPairId(pair.id);
    setPairDay(pair.dayIndex);
    setPairTime(pair.time);
    setPairSubject(pair.title);
    setPairRoom(pair.room);
    setPairTeacher(pair.teacher);
    setPairType(pair.type);
    setPairGroup(pair.group || '37В');
    setPairNotes(pair.notes || '');
    setIsAddPairModalOpen(true);
  };

  const handleAddPair = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingPairId) {
      const updated = scheduleItems.map(item =>
        item.id === editingPairId
          ? {
              ...item,
              dayIndex: pairDay,
              title: pairSubject,
              type: pairType,
              time: pairTime,
              room: pairRoom,
              teacher: pairTeacher,
              group: pairGroup,
              notes: pairNotes.trim()
            }
          : item
      );
      onUpdateSchedule(updated);
      localStorage.setItem('study_os_schedule_items', JSON.stringify(updated));
      showToast('Пара в расписании обновлена!', 'success');
    } else {
      const newPair: ScheduleItem = {
        id: `sch-${Date.now()}`,
        dayIndex: pairDay,
        title: pairSubject,
        type: pairType,
        time: pairTime,
        room: pairRoom,
        teacher: pairTeacher,
        group: pairGroup,
        color: 'blue',
        notes: pairNotes.trim()
      };

      const updated = [...scheduleItems, newPair];
      onUpdateSchedule(updated);
      localStorage.setItem('study_os_schedule_items', JSON.stringify(updated));
      showToast('Пара успешно добавлена в расписание!', 'success');
    }
    setIsAddPairModalOpen(false);
    setEditingPairId(null);
  };

  const handleDeletePair = (pairId: string) => {
    const updated = scheduleItems.filter(item => item.id !== pairId);
    onUpdateSchedule(updated);
    localStorage.setItem('study_os_schedule_items', JSON.stringify(updated));
    showToast('Пара удалена из расписания', 'success');
  };

  const handleClearDaySchedule = () => {
    if (!window.confirm(`Удалить все пары за день: ${DAYS[selectedDayIndex]}?`)) return;
    const updated = scheduleItems.filter(item => item.dayIndex !== selectedDayIndex);
    onUpdateSchedule(updated);
    localStorage.setItem('study_os_schedule_items', JSON.stringify(updated));
    showToast(`Расписание на ${DAYS[selectedDayIndex]} очищено`, 'success');
  };

  const scopedScheduleItems = useMemo(() => {
    if (selectedInstitutionScope === 'all' || !scopeGroupNames) return scheduleItems;
    return scheduleItems.filter(item => !item.group || scopeGroupNames.has(item.group));
  }, [scheduleItems, selectedInstitutionScope, scopeGroupNames]);

  const daySchedule = useMemo(() => {
    return scopedScheduleItems.filter(item => item.dayIndex === selectedDayIndex);
  }, [scopedScheduleItems, selectedDayIndex]);

  const [isResettingAllProgress, setIsResettingAllProgress] = useState(false);

  const handleResetAllProgress = async () => {
    if (!window.confirm('ВНИМАНИЕ! Это обнулит весь прогресс тем, оценки за тесты, журнал, чекпоинты и сданные практические работы у ВСЕХ пользователей (на всех устройствах). Продолжить?')) {
      return;
    }
    setIsResettingAllProgress(true);
    try {
      await resetAllUsersProgressInDb();
      showToast('Весь прогресс у всех пользователей полностью сброшен!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Ошибка при сбросе прогресса', 'error');
    } finally {
      setIsResettingAllProgress(false);
    }
  };

  return (
    <div className="p-3 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-4 sm:space-y-6">
      {/* Toast Feedback Notification (clears mobile bottom bar) */}
      {toastMessage && (
        <div className={`fixed bottom-20 sm:bottom-6 right-3 sm:right-6 left-3 sm:left-auto z-50 px-4 py-3 rounded-xl shadow-lg border text-xs sm:text-sm font-semibold flex items-center gap-2.5 transition-all ${
          toastMessage.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
            : 'bg-rose-50 dark:bg-rose-950 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
        }`}>
          {toastMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-rose-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-rose-500/20">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-[#F3F3EF] tracking-tight">
                Панель управления сайтом
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300">
                Super Admin
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#8E95A2] mt-1">
              Глобальное управление всей платформой (без привязки к группе): учреждения, группы, пароли, участники, дисциплины и расписание
            </p>
          </div>
        </div>

        {/* Database Status & Global Reset */}
        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          <button
            type="button"
            disabled={isResettingAllProgress}
            onClick={handleResetAllProgress}
            title="Обнулить прогресс тем, оценки и практические у всех пользователей на всех устройствах"
            className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
          >
            {isResettingAllProgress ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            <span>Сбросить прогресс у всех</span>
          </button>

          {hasSupabase ? (
            <div className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                Supabase Online (Синхронизировано)
              </span>
            </div>
          ) : (
            <div className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                Локальный режим
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Metrics Row (Site-Wide Summary & Quick Shortcuts) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('institutions')}
          className="text-left p-4 rounded-xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] hover:border-blue-400/60 shadow-xs transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#6B7280] dark:text-[#8E95A2] mb-1">
            <span className="text-xs font-medium">Учреждений</span>
            <Building2 className="w-4 h-4 text-blue-600" />
          </div>
          <span className="text-2xl font-bold text-[#111827] dark:text-[#F3F3EF]">{institutionsList.length}</span>
          <span className="text-[11px] text-gray-400 block mt-0.5">Колледжи и школы</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('groups')}
          className="text-left p-4 rounded-xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] hover:border-emerald-400/60 shadow-xs transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#6B7280] dark:text-[#8E95A2] mb-1">
            <span className="text-xs font-medium">Групп</span>
            <FolderPlus className="w-4 h-4 text-emerald-500" />
          </div>
          <span className="text-2xl font-bold text-[#111827] dark:text-[#F3F3EF]">{scopedCollegeGroups.length}</span>
          <span className="text-[11px] text-gray-400 block mt-0.5">Учебные группы</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className="text-left p-4 rounded-xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] hover:border-blue-400/60 shadow-xs transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#6B7280] dark:text-[#8E95A2] mb-1">
            <span className="text-xs font-medium">Участников</span>
            <Users className="w-4 h-4 text-blue-500" />
          </div>
          <span className="text-2xl font-bold text-[#111827] dark:text-[#F3F3EF]">{filteredUsers.length}</span>
          <span className="text-[11px] text-gray-400 block mt-0.5">Студенты и препод.</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('subjects')}
          className="text-left p-4 rounded-xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] hover:border-indigo-400/60 shadow-xs transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#6B7280] dark:text-[#8E95A2] mb-1">
            <span className="text-xs font-medium">Предметов</span>
            <BookOpen className="w-4 h-4 text-indigo-500" />
          </div>
          <span className="text-2xl font-bold text-[#111827] dark:text-[#F3F3EF]">{allSubjects.length}</span>
          <span className="text-[11px] text-gray-400 block mt-0.5">В учебном плане</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('teachers')}
          className="text-left p-4 rounded-xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] hover:border-amber-400/60 shadow-xs transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#6B7280] dark:text-[#8E95A2] mb-1">
            <span className="text-xs font-medium">Преподавателей</span>
            <GraduationCap className="w-4 h-4 text-amber-500" />
          </div>
          <span className="text-2xl font-bold text-[#111827] dark:text-[#F3F3EF]">{teachersList.length}</span>
          <span className="text-[11px] text-gray-400 block mt-0.5">ЦК / кафедры</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('schedule')}
          className="text-left p-4 rounded-xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] hover:border-rose-400/60 shadow-xs transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#6B7280] dark:text-[#8E95A2] mb-1">
            <span className="text-xs font-medium">Пар</span>
            <Calendar className="w-4 h-4 text-rose-500" />
          </div>
          <span className="text-2xl font-bold text-[#111827] dark:text-[#F3F3EF]">{scopedScheduleItems.length}</span>
          <span className="text-[11px] text-gray-400 block mt-0.5">Активные занятия</span>
        </button>
      </div>

      {/* Global Institution Scope Selector + Quick Create Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          <span className="text-xs font-semibold text-[#6B7280] dark:text-[#8E95A2] shrink-0 flex items-center gap-1.5 pr-1">
            <Building2 className="w-3.5 h-3.5 text-blue-600" />
            Область:
          </span>
          <button
            type="button"
            onClick={() => setSelectedInstitutionScope('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
              selectedInstitutionScope === 'all'
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'bg-gray-100 dark:bg-[#181B21] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'
            }`}
          >
            Все учреждения (весь сайт)
          </button>
          {institutionsList.map(inst => (
            <button
              key={inst.id}
              type="button"
              onClick={() => setSelectedInstitutionScope(inst.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                selectedInstitutionScope === inst.id
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'bg-gray-100 dark:bg-[#181B21] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'
              }`}
            >
              {inst.shortName || inst.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openCreateInstModal}
            className="px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100 text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Новое учреждение</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateGroupModal()}
            className="px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Новая группа</span>
          </button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-[#E5E7EB] dark:border-[#262A32] pb-2 overflow-x-auto no-scrollbar py-1">
        <button
          type="button"
          onClick={() => setActiveTab('institutions')}
          className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'institutions'
              ? 'bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
              : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F3EF]'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Учреждения ({institutionsList.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('groups')}
          className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'groups'
              ? 'bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
              : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F3EF]'
          }`}
        >
          <FolderPlus className="w-4 h-4" />
          <span>Группы ({scopedCollegeGroups.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'users'
              ? 'bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
              : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F3EF]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Участники ({filteredUsers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('subjects')}
          className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'subjects'
              ? 'bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
              : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F3EF]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Предметы ({allSubjects.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('teachers')}
          className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'teachers'
              ? 'bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
              : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F3EF]'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>Преподаватели ({teachersList.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('schedule')}
          className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'schedule'
              ? 'bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
              : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F3EF]'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Расписание ({scheduleItems.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('journal')}
          className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'journal'
              ? 'bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
              : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F3EF]'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Журнал оценок</span>
        </button>
      </div>

      {/* =====================================================================
          TAB 1: УЧАСТНИКИ САЙТА (С УДАЛЕНИЕМ В 1 КЛИК С ПОДТВЕРЖДЕНИЕМ)
          ===================================================================== */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          {/* Controls: Search and Filters */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Поиск по ФИО, email или группе..."
                value={userSearchQuery}
                onChange={e => setUserSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 sm:py-1.5 text-base sm:text-sm rounded-lg bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-1 bg-gray-100 dark:bg-[#181B21] p-1 rounded-lg border border-gray-200 dark:border-gray-800 text-xs font-semibold overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setUserRoleFilter('all')}
                className={`px-3 py-1.5 sm:py-1 rounded-md transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                  userRoleFilter === 'all'
                    ? 'bg-white dark:bg-[#252B35] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-200'
                }`}
              >
                Все ({usersList.length})
              </button>
              <button
                type="button"
                onClick={() => setUserRoleFilter('student')}
                className={`px-3 py-1.5 sm:py-1 rounded-md transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                  userRoleFilter === 'student'
                    ? 'bg-white dark:bg-[#252B35] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-200'
                }`}
              >
                Студенты
              </button>
              <button
                type="button"
                onClick={() => setUserRoleFilter('teacher')}
                className={`px-3 py-1.5 sm:py-1 rounded-md transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                  userRoleFilter === 'teacher'
                    ? 'bg-white dark:bg-[#252B35] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-200'
                }`}
              >
                Преподаватели
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsAddUserModalOpen(true)}
              className="px-3.5 py-2 sm:py-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>Добавить участника</span>
            </button>
          </div>

          {/* Users Table / List */}
          <div className="rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs overflow-hidden">
            {isLoadingUsers ? (
              <div className="p-12 text-center flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                <span className="text-xs text-gray-500">Загрузка списка участников...</span>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-12 text-center text-gray-500 text-xs">
                Участники не найдены.
              </div>
            ) : (
              <>
                {/* Mobile Cards List (< md screens) */}
                <div className="block md:hidden divide-y divide-gray-100 dark:divide-gray-800">
                  {filteredUsers.map(user => {
                    const isSelf = user.id === currentUser.id || isSuperAdminEmail(user.email, user.name);
                    return (
                      <div key={user.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${
                              user.role === 'admin'
                                ? 'bg-rose-600'
                                : user.role === 'teacher'
                                ? 'bg-indigo-600'
                                : 'bg-[#2563EB]'
                            }`}>
                              {user.name ? user.name.slice(0, 2).toUpperCase() : 'УЧ'}
                            </div>
                            <div className="min-w-0">
                              <span className="font-semibold text-sm text-[#111827] dark:text-[#F3F3EF] block truncate">
                                {user.name || 'Без имени'}
                              </span>
                              <span className="text-xs font-mono text-gray-500 dark:text-gray-400 block truncate">
                                {user.email || '—'}
                              </span>
                              {isSelf && (
                                <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium block">
                                  (Вы / Текущий администратор)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <div>
                            <label className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 block mb-1">
                              Роль
                            </label>
                            <select
                              value={user.role}
                              disabled={isSelf}
                              onChange={(e) => handleRoleChange(user, e.target.value as UserRole)}
                              className={`w-full px-2.5 py-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                                user.role === 'admin'
                                  ? 'bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                                  : user.role === 'teacher'
                                  ? 'bg-indigo-50 dark:bg-indigo-950/70 border-indigo-200 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300'
                                  : 'bg-blue-50 dark:bg-blue-950/70 border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300'
                              }`}
                            >
                              <option value="student">Студент</option>
                              <option value="teacher">Преподаватель</option>
                              <option value="admin">Администратор</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 block mb-1">
                              Группа
                            </label>
                            <select
                              value={user.group || '37В'}
                              disabled={isSelf || user.role === 'teacher'}
                              onChange={(e) => handleUserGroupChange(user, e.target.value)}
                              className="w-full px-2.5 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 font-medium"
                            >
                              {collegeGroups.map(g => (
                                <option key={g.id} value={g.name}>
                                  Гр. {g.name} ({g.course} к.)
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800/80">
                          {user.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleRoleChange(user, 'admin')}
                              className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-rose-500" />
                              <span>Сделать админом</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setUserToDelete(user)}
                            className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold ${
                              isSelf
                                ? 'opacity-30 cursor-not-allowed text-gray-400'
                                : 'text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Удалить</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table View (>= md screens) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-[#181B21]/50 text-gray-500 font-semibold text-[11px] uppercase tracking-wider">
                        <th className="py-3 px-4">Участник</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Роль</th>
                        <th className="py-3 px-4">Группа / Курс</th>
                        <th className="py-3 px-4 text-right">Действие</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {filteredUsers.map(user => {
                        const isSelf = user.id === currentUser.id || isSuperAdminEmail(user.email, user.name);
                        return (
                          <tr key={user.id} className="hover:bg-gray-50/50 dark:hover:bg-[#181B21]/40 transition-colors">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${
                                  user.role === 'admin'
                                    ? 'bg-rose-600'
                                    : user.role === 'teacher'
                                    ? 'bg-indigo-600'
                                    : 'bg-[#2563EB]'
                                }`}>
                                  {user.name ? user.name.slice(0, 2).toUpperCase() : 'УЧ'}
                                </div>
                                <div>
                                  <span className="font-semibold text-[#111827] dark:text-[#F3F3EF] block">
                                    {user.name || 'Без имени'}
                                  </span>
                                  {isSelf && (
                                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                                      (Вы / Текущий администратор)
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-4 font-mono text-gray-600 dark:text-gray-400 text-xs">
                              {user.email || '—'}
                            </td>

                            <td className="py-3 px-4">
                              <select
                                value={user.role}
                                disabled={isSelf}
                                onChange={(e) => handleRoleChange(user, e.target.value as UserRole)}
                                title={isSelf ? 'Нельзя изменить роль текущего супер-администратора' : 'Изменить роль пользователя'}
                                className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-all cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500/50 ${
                                  user.role === 'admin'
                                    ? 'bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                                    : user.role === 'teacher'
                                    ? 'bg-indigo-50 dark:bg-indigo-950/70 border-indigo-200 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300'
                                    : 'bg-blue-50 dark:bg-blue-950/70 border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300'
                                }`}
                              >
                                <option value="student">Студент</option>
                                <option value="teacher">Преподаватель</option>
                                <option value="admin">Администратор</option>
                              </select>
                            </td>

                            <td className="py-3 px-4">
                              <select
                                value={user.group || '37В'}
                                disabled={isSelf || user.role === 'teacher'}
                                onChange={(e) => handleUserGroupChange(user, e.target.value)}
                                className="px-2 py-1 text-xs rounded-lg bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer font-medium"
                                title="Перевести в другую учебную группу"
                              >
                                {collegeGroups.map(g => (
                                  <option key={g.id} value={g.name}>
                                    Группа {g.name} ({g.course} к.)
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {user.role !== 'admin' && (
                                  <button
                                    type="button"
                                    onClick={() => handleRoleChange(user, 'admin')}
                                    title="Назначить администратором платформы"
                                    className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5 text-rose-500" />
                                    <span className="hidden sm:inline">Сделать админом</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isSelf}
                                  onClick={() => setUserToDelete(user)}
                                  title={isSelf ? 'Нельзя удалить текущего администратора' : 'Удалить участника из базы данных'}
                                  className={`p-2 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold ${
                                    isSelf
                                      ? 'opacity-30 cursor-not-allowed text-gray-400'
                                      : 'text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-transparent hover:border-rose-200 dark:hover:border-rose-900/60'
                                  }`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                  <span className="hidden sm:inline">Удалить</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB: ГРУППЫ КОЛЛЕДЖА (СОЗДАНИЕ, НАСТРОЙКА, УДАЛЕНИЕ)
          ===================================================================== */}
      {/* =====================================================================
          TAB: УЧЕБНЫЕ ЗАВЕДЕНИЯ (КОЛЛЕДЖИ / ВУЗЫ)
          ===================================================================== */}
      {activeTab === 'institutions' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs">
            <div>
              <h2 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                Учебные заведения ({institutionsList.length})
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-[#8E95A2] mt-0.5">
                Добавление колледжей/школ и распределение учебных групп по учреждениям
              </p>
            </div>

            <button
              type="button"
              onClick={openCreateInstModal}
              className="px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Добавить учреждение</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {institutionsList.map(inst => {
              const instGroups = collegeGroups.filter(g => (g.institutionId || DEFAULT_INSTITUTION_ID) === inst.id);
              const instStudentsCount = usersList.filter(u =>
                (u.institutionId || DEFAULT_INSTITUTION_ID) === inst.id ||
                instGroups.some(g => g.name === u.group)
              ).length;
              const isDefaultInst = inst.id === DEFAULT_INSTITUTION_ID;

              return (
                <div
                  key={inst.id}
                  className="p-5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col justify-between gap-4 hover:border-blue-500/30 transition-all"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900/40">
                          <Building2 className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-bold text-[#111827] dark:text-[#F3F3EF] leading-snug">
                            {inst.name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            {inst.city && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 dark:bg-[#181B21] text-gray-600 dark:text-gray-300">
                                <MapPin className="w-2.5 h-2.5" />
                                {inst.city}
                              </span>
                            )}
                            {inst.shortName && inst.shortName !== inst.name && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                                {inst.shortName}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {isDefaultInst ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                          Основное
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setInstToDelete(inst)}
                          title="Удалить учреждение"
                          className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {inst.description && (
                      <p className="text-xs text-[#6B7280] dark:text-[#8E95A2] leading-relaxed">
                        {inst.description}
                      </p>
                    )}

                    <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-gray-500 font-medium">Групп в учреждении:</span>
                        <span className="font-bold text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800/80 px-2 py-0.5 rounded-md">
                          {instGroups.length}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-500 font-medium">Участников:</span>
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {instStudentsCount}
                        </span>
                      </div>
                      {instGroups.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {instGroups.map(g => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => {
                                setSelectedInstitutionScope(inst.id);
                                setActiveTab('groups');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-gray-100 dark:bg-[#181B21] hover:bg-blue-50 dark:hover:bg-blue-950/40 text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
                            >
                              {g.accessPassword && <Lock className="w-2.5 h-2.5 text-amber-500" />}
                              {g.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => openEditInstModal(inst)}
                      className="py-2 px-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-[#1A1E24] text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Изменить</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedInstitutionScope(inst.id);
                        setActiveTab('groups');
                      }}
                      className="py-2 px-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-[#1A1E24] text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>Группы ({instGroups.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openCreateGroupModal(inst.id)}
                      className="flex-1 py-2 px-3 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 hover:bg-blue-100 text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Добавить группу</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB: ГРУППЫ КОЛЛЕДЖА (СОЗДАНИЕ И УДАЛЕНИЕ)
          ===================================================================== */}
      {activeTab === 'groups' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs">
            <div>
              <h2 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                {selectedInstitutionScope === 'all'
                  ? `Учебные группы платформы (${scopedCollegeGroups.length})`
                  : `Группы учреждения «${getInstitutionById(selectedInstitutionScope).shortName || getInstitutionById(selectedInstitutionScope).name}» (${scopedCollegeGroups.length})`}
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-[#8E95A2] mt-0.5">
                Создание учебных групп, привязка к учреждениям, установка пароля и дисциплин
              </p>
            </div>

            <button
              type="button"
              onClick={() => openCreateGroupModal()}
              className="px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Создать группу</span>
            </button>
          </div>

          {/* Groups Grid */}
          {scopedCollegeGroups.length === 0 ? (
            <div className="p-10 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] text-center space-y-3">
              <FolderPlus className="w-8 h-8 text-gray-300 dark:text-gray-700 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#111827] dark:text-[#F3F3EF]">
                  В выбранном учреждении пока нет учебных групп
                </p>
                <p className="text-xs text-gray-500">
                  Создайте первую группу, и она сразу появится при выборе этого учреждения после регистрации.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCreateGroupModal()}
                className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Создать первую группу</span>
              </button>
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {scopedCollegeGroups.map(group => {
              const studentsInGroup = usersList.filter(u => (u.group || '37В') === group.name);
              const isBaseGroup = group.id === '37v' || group.id === 'grp-37v' || group.name === '37В';
              const inst = getInstitutionById(group.institutionId);

              return (
                <div 
                  key={group.id}
                  className="p-5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col justify-between gap-4 hover:border-blue-500/30 transition-all"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center font-bold text-base border border-blue-100 dark:border-blue-900/40 shrink-0">
                          {group.name}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                            Группа {group.name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 dark:bg-[#181B21] text-gray-600 dark:text-gray-300">
                              {group.course} курс
                            </span>
                            {group.accessPassword ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50">
                                <Lock className="w-2.5 h-2.5" />
                                Пароль: {group.accessPassword}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300">
                                <Unlock className="w-2.5 h-2.5" />
                                Свободный вход
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {isBaseGroup ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                          Базовая
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setGroupToDelete(group)}
                          title="Удалить группу"
                          className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA]">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{inst.shortName || inst.name}</span>
                    </div>

                    <p className="text-xs text-[#6B7280] dark:text-[#8E95A2] leading-relaxed line-clamp-2">
                      {group.specialty || 'Специальность не указана'}
                    </p>

                    <div className="pt-2 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs">
                      <span className="text-gray-500 font-medium">Студентов в группе:</span>
                      <span className="font-bold text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800/80 px-2 py-0.5 rounded-md">
                        {studentsInGroup.length}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500 font-medium">Предметов:</span>
                      <span className="font-semibold text-blue-600 dark:text-blue-400">
                        {group.subjectIds?.length || allSubjects.length} дисциплин
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => openEditGroupModal(group)}
                      className="py-2 px-3 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 hover:bg-blue-100 text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      title="Редактировать группу, пароль и дисциплины"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Настроить</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserSearchQuery(group.name);
                        setActiveTab('users');
                      }}
                      className="flex-1 py-2 px-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-[#1A1E24] text-xs font-semibold text-gray-700 dark:text-gray-300 text-center transition-colors cursor-pointer"
                    >
                      Состав ({studentsInGroup.length})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 2: ПРЕДМЕТЫ (ДОБАВЛЕНИЕ, РЕДАКТИРОВАНИЕ И КОНСТРУКТОР КОНТЕНТА)
          ===================================================================== */}
      {activeTab === 'subjects' && (
        managingSubject ? (
          <AdminSubjectContentManager
            subject={managingSubject}
            onUpdateSubject={(sid, patch) => onUpdateSubject?.(sid, patch)}
            onSaveSubjectTopics={(sid, topics) => onSaveSubjectTopics?.(sid, topics)}
            onResetSubject={onResetSubject}
            hasOverrides={Boolean(subjectOverrides[managingSubject.id] || customSubjectTopics[managingSubject.id])}
            onClose={() => setManagingSubjectId(null)}
            onToast={showToast}
          />
        ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                Учебные дисциплины ({allSubjects.length})
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Добавляйте предметы, редактируйте темы, тексты конспектов, тесты и самостойки
              </p>
            </div>
            <button
              type="button"
              onClick={openAddSubjectModal}
              className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-xs transition-colors self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Добавить предмет</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {allSubjects.map(subj => {
              const isCustom = subj.id.startsWith('custom-subj-');
              const hasLocalEdits = Boolean(subjectOverrides[subj.id] || customSubjectTopics[subj.id]);
              const testsCount = subj.topics.filter(t => Boolean(t.test)).length;
              return (
                <div 
                  key={subj.id}
                  className="p-5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center font-bold text-xs shrink-0 px-1 text-center">
                          {subj.shortTitle || (subj.title ? subj.title.slice(0, 4).toUpperCase() : 'ПР')}
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-[#111827] dark:text-[#F3F3EF] leading-snug">
                            {subj.title}
                          </h3>
                          <span className="text-[11px] text-gray-400">
                            Код: {subj.code} • {subj.group} ({subj.course} курс)
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isCustom && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            Своя
                          </span>
                        )}
                        {!isCustom && hasLocalEdits && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                            Изменено
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-gray-500 line-clamp-2">
                      {subj.subtitle || subj.department}
                    </p>

                    <div className="pt-2 grid grid-cols-3 gap-2 text-xs text-gray-600 dark:text-gray-400 border-t border-gray-100 dark:border-gray-800">
                      <div>
                        <span className="text-gray-400 text-[11px] block">Преподаватель:</span>
                        <span className="font-semibold text-gray-800 dark:text-gray-200 truncate block">{subj.teacher}</span>
                      </div>
                      <div>
                        <span className="text-gray-400 text-[11px] block">Темы / Тесты:</span>
                        <span className="font-semibold text-gray-800 dark:text-gray-200">{subj.topics.length} т. / {testsCount} тест.</span>
                      </div>
                      <div>
                        <span className="text-gray-400 text-[11px] block">Практ. / Самост.:</span>
                        <span className="font-semibold text-gray-800 dark:text-gray-200">{subj.practicalWorks.length} раб.</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setManagingSubjectId(subj.id)}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Темы, тексты и самостойки</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditSubjectModal(subj)}
                        className="px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1 cursor-pointer"
                        title="Редактировать параметры дисциплины"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Параметры</span>
                      </button>

                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => setSubjectToDelete(subj)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          title="Удалить предмет"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        )
      )}

      {/* =====================================================================
          TAB 3: ПРЕПОДАВАТЕЛИ (ДОБАВЛЕНИЕ И ЗАКРЕПЛЕНИЕ ПРЕДМЕТОВ)
          ===================================================================== */}
      {activeTab === 'teachers' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
              Преподавательский состав колледжа ({teachersList.length})
            </h2>
            <button
              type="button"
              onClick={openAddTeacherModal}
              className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Добавить преподавателя</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teachersList.map(teacher => {
              return (
                <div 
                  key={teacher.id}
                  className="p-5 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-sm shrink-0 border border-indigo-100 dark:border-indigo-900/40">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-[#111827] dark:text-[#F3F3EF]">
                          {teacher.name}
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5">{teacher.department}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditTeacherModal(teacher)}
                        title="Редактировать преподавателя"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTeacherToDelete(teacher)}
                        title="Удалить преподавателя"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-gray-600 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-gray-800">
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="font-mono">{teacher.email}</span>
                    </div>
                    {teacher.room && (
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span>{teacher.room}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-1">
                    <span className="text-[11px] font-semibold text-gray-500 block">Закрепленные дисциплины:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {teacher.subjects && teacher.subjects.length > 0 ? (
                        teacher.subjects.map(sId => {
                          const subj = allSubjects.find(s => s.id === sId || s.code === sId);
                          return (
                            <span 
                              key={sId}
                              className="px-2 py-0.5 rounded-md text-[11px] bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium"
                            >
                              {subj ? subj.shortTitle || subj.title : sId}
                            </span>
                          );
                        })
                      ) : (
                        <span className="text-xs text-gray-400 italic">Все профильные предметы</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: РАСПИСАНИЕ (БЫСТРОЕ ДОБАВЛЕНИЕ И РЕДАКТИРОВАНИЕ ПАР)
          ===================================================================== */}
      {activeTab === 'schedule' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                Управление расписанием занятий
              </h2>
              <p className="text-xs text-gray-500">Добавление, редактирование и удаление пар по дням недели</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {daySchedule.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearDaySchedule}
                  className="px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  Очистить день
                </button>
              )}
              <button
                type="button"
                onClick={() => openAddPairModal(selectedDayIndex)}
                className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Добавить пару в расписание</span>
              </button>
            </div>
          </div>

          {/* Days Selector */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {DAYS.map((dayName, idx) => {
              const count = scopedScheduleItems.filter(i => i.dayIndex === idx).length;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedDayIndex(idx)}
                  className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                    selectedDayIndex === idx
                      ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20 shadow-xs'
                      : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-[#15181E] text-gray-600 dark:text-gray-400 hover:border-gray-300'
                  }`}
                >
                  <span className="text-xs font-bold block">{dayName}</span>
                  <span className="text-[10px] text-gray-400 mt-0.5 block">{count} {count === 1 ? 'пара' : count > 1 && count < 5 ? 'пары' : 'пар'}</span>
                </button>
              );
            })}
          </div>

          {/* Schedule for the selected day */}
          <div className="rounded-2xl bg-white dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#262A32] shadow-xs p-5 space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <span className="text-sm font-bold text-[#111827] dark:text-[#F3F3EF]">
                Расписание на {DAYS[selectedDayIndex]}
              </span>
              <span className="text-xs text-gray-400">
                {daySchedule.length === 0 ? 'Занятий нет' : `${daySchedule.length} занятий`}
              </span>
            </div>

            {daySchedule.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <Calendar className="w-8 h-8 text-gray-300 dark:text-gray-700 mx-auto" />
                <p className="text-xs text-gray-500">На этот день пары пока не добавлены.</p>
                <button
                  type="button"
                  onClick={() => openAddPairModal(selectedDayIndex)}
                  className="px-3.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer mt-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Добавить первую пару</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {daySchedule.map(pair => (
                  <div
                    key={pair.id}
                    className="p-3.5 rounded-xl border border-gray-100 dark:border-gray-800/80 bg-gray-50/50 dark:bg-[#181B21]/50 flex items-center justify-between gap-3 hover:border-gray-200 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 py-1 px-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-mono text-xs font-bold text-center shrink-0">
                        {pair.time}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-[#111827] dark:text-[#F3F3EF]">
                            {pair.title}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                            {pair.type}
                          </span>
                          {pair.group && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                              {pair.group}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-gray-500 mt-1 flex-wrap">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-gray-400" />
                            {pair.room}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <GraduationCap className="w-3 h-3 text-gray-400" />
                            {pair.teacher}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditPairModal(pair)}
                        title="Редактировать пару"
                        className="p-2 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePair(pair.id)}
                        title="Удалить пару"
                        className="p-2 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: ЖУРНАЛ ОЦЕНОК, ПРОВЕРКА РАБОТ И ПРОГРЕСС ГРУПП
          ===================================================================== */}
      {activeTab === 'journal' && allSubjects.length > 0 && (
        <div className="-mx-4 sm:-mx-6 lg:-mx-8">
          <TeacherDashboard
            subject={allSubjects[0]}
            currentUserGroup={scopedCollegeGroups[0]?.name || collegeGroups[0]?.name || '37В'}
            allSubjects={allSubjects}
            onSelectSubject={() => {
              setActiveTab('subjects');
              onSwitchTab?.('subjects');
            }}
          />
        </div>
      )}

      {/* =====================================================================
          MODAL: ПОДТВЕРЖДЕНИЕ УДАЛЕНИЯ ПОЛЬЗОВАТЕЛЯ ИЗ БАЗЫ ДАННЫХ
          ===================================================================== */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                  Удаление участника
                </h3>
                <span className="text-xs text-gray-500">Безвозвратное действие</span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              Вы уверены, что хотите удалить пользователя <strong className="text-gray-900 dark:text-white">{userToDelete.name}</strong> ({userToDelete.email})?
            </p>

            <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-800 dark:text-rose-300 space-y-1">
              <span className="font-semibold block">Внимание:</span>
              <p>
                Пользователь будет удалён из локального реестра и облачной базы данных Supabase. Все оценки за тесты и сданные практические работы будут стёрты без возможности восстановления.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeletingUser}
                onClick={() => setUserToDelete(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={isDeletingUser}
                onClick={handleConfirmDeleteUser}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-xs transition-colors disabled:opacity-50"
              >
                {isDeletingUser ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Удаление...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Да, удалить из базы данных</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: СОЗДАНИЕ / РЕДАКТИРОВАНИЕ ГРУППЫ
          ===================================================================== */}
      {isAddGroupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <FolderPlus className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                  {editingGroup ? `Настройка группы ${editingGroup.name}` : 'Создание учебной группы'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => { setIsAddGroupModalOpen(false); setEditingGroup(null); }}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateGroup} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Шифр группы:
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingGroup && (editingGroup.id === '37v' || editingGroup.id === 'grp-37v' || editingGroup.name === '37В'))}
                    placeholder="Например: 38В"
                    value={newGroupName}
                    onChange={e => setNewGroupName(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500 uppercase font-mono font-bold disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Курс обучения:
                  </label>
                  <select
                    value={newGroupCourse}
                    onChange={e => setNewGroupCourse(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value={1}>1 курс</option>
                    <option value={2}>2 курс</option>
                    <option value={3}>3 курс</option>
                    <option value={4}>4 курс</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Учебное заведение:
                </label>
                <select
                  value={newGroupInstitutionId}
                  onChange={e => setNewGroupInstitutionId(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  {institutionsList.map(inst => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Специальность / Отделение:
                </label>
                <input
                  type="text"
                  required
                  placeholder="ПОИТ — Программное обеспечение информационных технологий"
                  value={newGroupSpecialty}
                  onChange={e => setNewGroupSpecialty(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Пароль для входа в группу (необязательно):
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Оставьте пустым для свободного входа"
                    value={newGroupPassword}
                    onChange={e => setNewGroupPassword(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                  />
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                  Если задан пароль, студенты должны будут ввести его при выборе группы после регистрации.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1.5">
                  Дисциплины группы ({newGroupSelectedSubjs.length}):
                </label>
                <div className="max-h-36 overflow-y-auto p-2 rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 space-y-1">
                  {allSubjects.map(s => {
                    const isChecked = newGroupSelectedSubjs.includes(s.id);
                    return (
                      <label key={s.id} className="flex items-center gap-2 p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setNewGroupSelectedSubjs([...newGroupSelectedSubjs, s.id]);
                            } else {
                              setNewGroupSelectedSubjs(newGroupSelectedSubjs.filter(id => id !== s.id));
                            }
                          }}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="truncate text-gray-800 dark:text-gray-200">{s.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => { setIsAddGroupModalOpen(false); setEditingGroup(null); }}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingGroup ? 'Сохранить изменения' : 'Создать группу'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: УДАЛЕНИЕ ГРУППЫ
          ===================================================================== */}
      {groupToDelete && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                  Удаление учебной группы
                </h3>
                <span className="text-xs text-gray-500">Подтверждение действия</span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              Вы уверены, что хотите удалить группу <strong className="text-gray-900 dark:text-white">{groupToDelete.name}</strong>?
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setGroupToDelete(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteGroup}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Удалить группу</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: ДОБАВЛЕНИЕ / РЕДАКТИРОВАНИЕ УЧРЕЖДЕНИЯ
          ===================================================================== */}
      {isAddInstModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <Building2 className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                  {editingInst ? 'Редактирование учреждения' : 'Новое учебное заведение'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => { setIsAddInstModalOpen(false); setEditingInst(null); }}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveInstitution} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Полное название:
                </label>
                <input
                  type="text"
                  required
                  placeholder="Например: Лидский колледж УО «ГрГУ им. Янки Купалы»"
                  value={newInstName}
                  onChange={e => setNewInstName(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Краткое название:
                  </label>
                  <input
                    type="text"
                    placeholder="ЛК ГрГУ"
                    value={newInstShortName}
                    onChange={e => setNewInstShortName(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Город:
                  </label>
                  <input
                    type="text"
                    placeholder="г. Лида"
                    value={newInstCity}
                    onChange={e => setNewInstCity(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Описание (необязательно):
                </label>
                <textarea
                  rows={2}
                  placeholder="Факультеты, отделения, примечание для поступающих..."
                  value={newInstDescription}
                  onChange={e => setNewInstDescription(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => { setIsAddInstModalOpen(false); setEditingInst(null); }}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingInst ? 'Сохранить' : 'Добавить'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: УДАЛЕНИЕ УЧРЕЖДЕНИЯ
          ===================================================================== */}
      {instToDelete && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                  Удаление учебного заведения
                </h3>
                <span className="text-xs text-gray-500">Подтверждение действия</span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              Удалить учреждение <strong className="text-gray-900 dark:text-white">«{instToDelete.name}»</strong>? Все его группы будут автоматически перенесены в базовый колледж.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setInstToDelete(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteInstitution}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Удалить</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: ДОБАВЛЕНИЕ / РЕДАКТИРОВАНИЕ ПРЕДМЕТА
          ===================================================================== */}
      {isAddSubjectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl space-y-4 sm:my-8">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                  {editingSubject ? `Параметры дисциплины: ${editingSubject.title}` : 'Добавление нового предмета в программу'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => { setIsAddSubjectModalOpen(false); setEditingSubject(null); }}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubject} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Полное название дисциплины:
                </label>
                <input
                  type="text"
                  required
                  placeholder="Например: Архитектура вычислительных систем"
                  value={newSubjTitle}
                  onChange={e => setNewSubjTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Код предмета:
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Например: АВС"
                    value={newSubjCode}
                    onChange={e => setNewSubjCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500 uppercase font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Короткое название:
                  </label>
                  <input
                    type="text"
                    placeholder="Например: АВС"
                    value={newSubjShortTitle}
                    onChange={e => setNewSubjShortTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Преподаватель:
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Селедцов А.И."
                    value={newSubjTeacher}
                    onChange={e => setNewSubjTeacher(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Всего часов:
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="400"
                    value={newSubjTotalHours}
                    onChange={e => setNewSubjTotalHours(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Теория (ч):
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="300"
                    value={newSubjTheoryHours}
                    onChange={e => setNewSubjTheoryHours(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Практика (ч):
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="300"
                    value={newSubjPracticeHours}
                    onChange={e => setNewSubjPracticeHours(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Краткое описание (подзаголовок):
                </label>
                <input
                  type="text"
                  placeholder="Учебная дисциплина специальности ПОИТ / ТЭСВТ"
                  value={newSubjDescription}
                  onChange={e => setNewSubjDescription(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {!editingSubject && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                      Название вводной темы (Тема 1.1):
                    </label>
                    <input
                      type="text"
                      placeholder="Введение в дисциплину, цели и задачи курса"
                      value={newSubjIntroTopic}
                      onChange={e => setNewSubjIntroTopic(e.target.value)}
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                      Группы, которым подключить предмет:
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {collegeGroups.map(g => {
                        const checked = newSubjTargetGroups.includes(g.name);
                        return (
                          <label key={g.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-700 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setNewSubjTargetGroups([...newSubjTargetGroups, g.name]);
                                } else {
                                  setNewSubjTargetGroups(newSubjTargetGroups.filter(n => n !== g.name));
                                }
                              }}
                              className="rounded text-blue-600"
                            />
                            <span>{g.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => { setIsAddSubjectModalOpen(false); setEditingSubject(null); }}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingSubject ? 'Сохранить изменения' : 'Создать дисциплину'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: ДОБАВЛЕНИЕ / РЕДАКТИРОВАНИЕ ПРЕПОДАВАТЕЛЯ
          ===================================================================== */}
      {isAddTeacherModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl space-y-4 sm:my-8">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                  {editingTeacher ? 'Редактирование преподавателя' : 'Добавление преподавателя'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => { setIsAddTeacherModalOpen(false); setEditingTeacher(null); }}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTeacher} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  ФИО преподавателя:
                </label>
                <input
                  type="text"
                  required
                  placeholder="Например: Иванов Петр Сергеевич"
                  value={newTeacherName}
                  onChange={e => setNewTeacherName(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Рабочий Email:
                </label>
                <input
                  type="email"
                  placeholder="p.ivanov@lidacollege.by"
                  value={newTeacherEmail}
                  onChange={e => setNewTeacherEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Цикловая комиссия:
                  </label>
                  <input
                    type="text"
                    value={newTeacherDept}
                    onChange={e => setNewTeacherDept(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Кабинет:
                  </label>
                  <input
                    type="text"
                    value={newTeacherRoom}
                    onChange={e => setNewTeacherRoom(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1.5">
                  Закреплённые дисциплины ({newTeacherSelectedSubjs.length}):
                </label>
                <div className="max-h-36 overflow-y-auto p-2 rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 space-y-1">
                  {allSubjects.map(s => {
                    const isChecked = newTeacherSelectedSubjs.includes(s.id);
                    return (
                      <label key={s.id} className="flex items-center gap-2 p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setNewTeacherSelectedSubjs([...newTeacherSelectedSubjs, s.id]);
                            } else {
                              setNewTeacherSelectedSubjs(newTeacherSelectedSubjs.filter(id => id !== s.id));
                            }
                          }}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="truncate text-gray-800 dark:text-gray-200">{s.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => { setIsAddTeacherModalOpen(false); setEditingTeacher(null); }}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>Сохранить</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: ДОБАВЛЕНИЕ / РЕДАКТИРОВАНИЕ ПАРЫ В РАСПИСАНИЕ
          ===================================================================== */}
      {isAddPairModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl space-y-4 sm:my-8">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <Calendar className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                  {editingPairId ? 'Редактировать пару' : 'Добавить пару в расписание'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => { setIsAddPairModalOpen(false); setEditingPairId(null); }}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddPair} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    День недели:
                  </label>
                  <select
                    value={pairDay}
                    onChange={e => setPairDay(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                  >
                    {DAYS.map((d, i) => (
                      <option key={i} value={i}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Группа:
                  </label>
                  <select
                    value={pairGroup}
                    onChange={e => setPairGroup(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                  >
                    {collegeGroups.map(g => (
                      <option key={g.id} value={g.name}>{g.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Время пары:
                  </label>
                  <select
                    value={pairTime}
                    onChange={e => setPairTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer font-mono"
                  >
                    {TIME_SLOTS.map((t, i) => (
                      <option key={i} value={t}>{i + 1} пара ({t})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Тип занятия:
                  </label>
                  <select
                    value={pairType}
                    onChange={e => setPairType(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value="Лекция">Лекция</option>
                    <option value="Практическое занятие">Практика</option>
                    <option value="Лабораторная работа">Лаб. работа</option>
                    <option value="Самостоятельная работа">Самостоятельная</option>
                    <option value="Контрольная работа / ОКР">ОКР</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Предмет:
                </label>
                <select
                  value={pairSubject}
                  onChange={e => setPairSubject(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  {allSubjects.map(s => (
                    <option key={s.id} value={s.title}>{s.title} ({s.code})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Аудитория:
                  </label>
                  <input
                    type="text"
                    value={pairRoom}
                    onChange={e => setPairRoom(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Преподаватель:
                  </label>
                  <input
                    type="text"
                    list="admin-teachers-datalist"
                    value={pairTeacher}
                    onChange={e => setPairTeacher(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <datalist id="admin-teachers-datalist">
                    <option value="Селедцов Александр Игоревич" />
                    {teachersList.map(t => (
                      <option key={t.id} value={t.name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Заметка к паре (необязательно):
                </label>
                <input
                  type="text"
                  placeholder="Например: Принести отчёт или ноутбук"
                  value={pairNotes}
                  onChange={e => setPairNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => { setIsAddPairModalOpen(false); setEditingPairId(null); }}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingPairId ? 'Сохранить' : 'Добавить пару'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: РУЧНОЕ ДОБАВЛЕНИЕ УЧАСТНИКА (СТУДЕНТА / ПРЕПОДАВАТЕЛЯ)
          ===================================================================== */}
      {isAddUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <UserPlus className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                  Добавить участника
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddUserModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddManualUser} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  ФИО:
                </label>
                <input
                  type="text"
                  required
                  placeholder="Например: Сидоров Алексей Павлович"
                  value={manualUserName}
                  onChange={e => setManualUserName(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Email (необязательно):
                </label>
                <input
                  type="email"
                  placeholder="user@lidacollege.by"
                  value={manualUserEmail}
                  onChange={e => setManualUserEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Роль:</label>
                  <select
                    value={manualUserRole}
                    onChange={e => setManualUserRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF]"
                  >
                    <option value="student">Студент</option>
                    <option value="teacher">Преподаватель</option>
                    <option value="admin">Администратор</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Группа:</label>
                  <select
                    value={manualUserGroup}
                    disabled={manualUserRole === 'teacher'}
                    onChange={e => setManualUserGroup(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#181B21] border border-gray-200 dark:border-gray-800 text-[#111827] dark:text-[#F3F3EF] disabled:opacity-50"
                  >
                    {collegeGroups.map(g => (
                      <option key={g.id} value={g.name}>{g.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsAddUserModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Добавить</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Subject Deletion */}
      {subjectToDelete && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                  Удаление дисциплины
                </h3>
                <span className="text-xs text-gray-500">Удаление добавленного предмета</span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              Вы действительно хотите удалить предмет <strong className="text-gray-900 dark:text-white">{subjectToDelete.title}</strong>? Он исчезнет из расписания, древа тем и журнала оценок.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSubjectToDelete(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteSubject}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Удалить предмет</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Teacher Deletion */}
      {teacherToDelete && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#15181E] border border-gray-200 dark:border-gray-800 p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111827] dark:text-[#F3F3EF]">
                  Удаление преподавателя
                </h3>
                <span className="text-xs text-gray-500">Удаление профиля</span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              Вы действительно хотите удалить преподавателя <strong className="text-gray-900 dark:text-white">{teacherToDelete.name}</strong> ({teacherToDelete.email})?
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setTeacherToDelete(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteTeacher}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Удалить преподавателя</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
