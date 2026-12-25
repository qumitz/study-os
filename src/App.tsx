import {useAppearance} from './components/Optics'
import React, { useState, useEffect, useMemo } from 'react';
import { Sidebar, NavTab } from './components/Sidebar';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';
const SubjectDetail = React.lazy(() => import('./components/SubjectDetail').then(m=>({default:m.SubjectDetail})))
const ScheduleView = React.lazy(() => import('./components/ScheduleView').then(m=>({default:m.ScheduleView})))
const TeacherDashboard = React.lazy(() => import('./components/TeacherDashboard').then(m=>({default:m.TeacherDashboard})))
const AdminPanel = React.lazy(() => import('./components/AdminPanel').then(m=>({default:m.AdminPanel})))
import { AuthModal } from './components/AuthModal';
import { AuthScreen } from './components/AuthScreen';
import { OnboardingModal } from './components/OnboardingModal';
const SettingsView = React.lazy(() => import('./components/SettingsView').then(m=>({default:m.SettingsView})))
import { MobileNav } from './components/MobileNav';
import { MobileDrawer } from './components/MobileDrawer';
import { allSubjects, getSubjectById, defaultSubjectId } from './data/allSubjects';
import { applyGroupCheckpointsToProgress } from './lib/curriculumSync';
import { attachSubjectToGroups } from './lib/groupRegistry';
import {
  bootstrapCloudSync,
  patchGlobalCloudState,
  subscribeToRealtimeSync,
  fetchGlobalCloudState,
  applyGlobalCloudStateToLocal,
  wipeLocalProgressCaches,
  LAST_RESET_EPOCH_KEY
} from './lib/cloudSync';
import { StudentProgress, TopicStatus, User, UserRole, Topic, Subject, ThemeMode, ScheduleItem } from './types';
import { 
  getSupabaseClient, 
  isSupabaseConfigured, 
  fetchProfile, 
  syncUserSession,
  upsertProfile,
  fetchStudentProgressFromDb, 
  fetchAllUserProgressFromDb,
  syncProgressToDb, 
  signOutFromSupabase,
  completeOnboardingInSupabase,
  isSuperAdminEmail,
  updateUserRoleInDb,
  ADMIN_ACCESS_KEY
} from './lib/supabase';
import { registerStudentInGroup, updateStudentTopicGrade, getUserAssignedRole, saveUserRole } from './lib/studentRegistry';

export const defaultGuestUser: User = {
  id: '',
  name: 'Гость',
  email: '',
  role: 'student',
  group: '37В',
  course: 3
};

export default function App() {

  const appearance=useAppearance()
  const isDarkMode=appearance.dark
  const setIsDarkMode=(value:boolean)=>appearance.choose(value?'dark':'light')

  // User & Authentication state (real Supabase profile or guest)
  const [currentUser, setCurrentUser] = useState<User>(() => {
    const saved = localStorage.getItem('study_os_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Clean out legacy mock test profiles
        if (parsed.id === 'usr-student-1' || parsed.email === 'a.ivanov@student.lidacollege.by') {
          localStorage.removeItem('study_os_user');
          return defaultGuestUser;
        }
        if (isSuperAdminEmail(parsed.email, parsed.name)) {
          parsed.role = parsed.role || 'admin';
        } else {
          const assigned = getUserAssignedRole(parsed.id, parsed.email);
          if (assigned) {
            parsed.role = assigned;
          }
        }
        return parsed;
      } catch (e) {
        console.error('Failed to parse current user', e);
      }
    }
    return defaultGuestUser;
  });

  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [isInstitutionSwitcherOpen, setIsInstitutionSwitcherOpen] = useState<boolean>(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);

  // Automatically register student user in their group journal whenever user state updates
  useEffect(() => {
    if (currentUser?.id && currentUser.role === 'student' && currentUser.group) {
      registerStudentInGroup(currentUser);
    }
  }, [currentUser]);

  // Supabase Auth listener (Google OAuth & Email session sync)
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;

    // Check active session on startup
    client.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const profile = await syncUserSession(session.user);
        const assigned = getUserAssignedRole(profile.id, profile.email);
        if (assigned) {
          profile.role = assigned;
        }
        setCurrentUser(profile);
        localStorage.setItem('study_os_user', JSON.stringify(profile));
        if (profile.role === 'student') {
          registerStudentInGroup(profile);
        }
        if (profile.role === 'admin' || isSuperAdminEmail(profile.email, profile.name)) {
          setActiveTab((prev) => (prev === 'dashboard' ? 'admin' : prev));
        } else if (profile.role === 'teacher') {
          setActiveTab((prev) => (prev === 'dashboard' ? 'teacher' : prev));
        }
      } else {
        const saved = localStorage.getItem('study_os_user');
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed.id === 'usr-student-1') {
              localStorage.removeItem('study_os_user');
              setCurrentUser(defaultGuestUser);
            }
          } catch (e) {}
        }
      }
    });

    const { data: { subscription } } = client.auth.onAuthStateChange(async (event, session) => {
      if ((event === 'SIGNED_IN' || event === 'USER_UPDATED') && session?.user) {
        const profile = await syncUserSession(session.user);
        const assigned = getUserAssignedRole(profile.id, profile.email);
        if (assigned) {
          profile.role = assigned;
        }
        setCurrentUser(profile);
        localStorage.setItem('study_os_user', JSON.stringify(profile));
        if (profile.role === 'student') {
          registerStudentInGroup(profile);
        }
        if (profile.role === 'admin' || isSuperAdminEmail(profile.email, profile.name)) {
          setActiveTab((prev) => (prev === 'dashboard' ? 'admin' : prev));
        } else if (profile.role === 'teacher') {
          setActiveTab((prev) => (prev === 'dashboard' ? 'teacher' : prev));
        }
      } else if (event === 'SIGNED_OUT') {
        setCurrentUser(defaultGuestUser);
        localStorage.removeItem('study_os_user');
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Active subject selection
  const [activeSubjectId, setActiveSubjectId] = useState<string>(() => {
    const saved = localStorage.getItem('study_os_active_subject_id');
    return saved || defaultSubjectId;
  });

  // Admin custom subjects state (stored in localStorage)
  const [customSubjects, setCustomSubjects] = useState<Subject[]>(() => {
    try {
      const saved = localStorage.getItem('study_os_custom_subjects');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Failed to parse custom subjects', e);
      return [];
    }
  });

  // Admin overrides for built-in and custom subjects (title, hours, sections, practicalWorks, etc.)
  const [subjectOverrides, setSubjectOverrides] = useState<Record<string, Partial<Subject>>>(() => {
    try {
      const saved = localStorage.getItem('study_os_subject_overrides');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      console.error('Failed to parse subject overrides', e);
      return {};
    }
  });

  // Admin custom topics state (per-subject, for both built-in and custom subjects)
  const [customSubjectTopics, setCustomSubjectTopics] = useState<Record<string, Topic[]>>(() => {
    const result: Record<string, Topic[]> = {};
    const initialList = [...allSubjects];
    try {
      const savedCustom = localStorage.getItem('study_os_custom_subjects');
      if (savedCustom) {
        const parsedCustom: Subject[] = JSON.parse(savedCustom);
        if (Array.isArray(parsedCustom)) initialList.push(...parsedCustom);
      }
    } catch {}

    initialList.forEach((s) => {
      const saved = localStorage.getItem(`study_os_subject_topics_${s.id}`);
      if (saved) {
        try {
          result[s.id] = JSON.parse(saved);
        } catch (e) {
          console.error('Failed to parse custom topics for', s.id, e);
        }
      } else if (s.id === 'secbasics') {
        const legacy = localStorage.getItem('study_os_subject_topics');
        if (legacy) {
          try {
            result[s.id] = JSON.parse(legacy);
          } catch (e) {
            console.error('Failed to parse legacy topics', e);
          }
        }
      }
    });
    return result;
  });

  // Combined subjects: official college subjects + custom admin subjects, with overrides & custom topics applied
  const subjects = useMemo(() => {
    return [...allSubjects, ...customSubjects].map((base) => {
      const override = subjectOverrides[base.id] || {};
      const mergedTopics = customSubjectTopics[base.id] || override.topics || base.topics;
      return {
        ...base,
        ...override,
        topics: mergedTopics
      };
    });
  }, [customSubjects, subjectOverrides, customSubjectTopics]);

  // Schedule items state
  const [scheduleItems, setScheduleItems] = useState<ScheduleItem[]>(() => {
    try {
      const saved = localStorage.getItem('study_os_schedule_items');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const handleUpdateSchedule = (newItems: ScheduleItem[]) => {
    setScheduleItems(newItems);
    localStorage.setItem('study_os_schedule_items', JSON.stringify(newItems));
    patchGlobalCloudState({ scheduleItems: newItems }).catch(() => {});
  };

  const handleAddSubject = (newSubject: Subject, targetGroups: string[] = ['37В']) => {
    setCustomSubjects((prev) => {
      const updated = [...prev, newSubject];
      localStorage.setItem('study_os_custom_subjects', JSON.stringify(updated));
      patchGlobalCloudState({ customSubjects: updated }).catch(() => {});
      return updated;
    });
    attachSubjectToGroups(newSubject.id, targetGroups);
  };

  const handleUpdateSubject = (subjectId: string, patch: Partial<Subject>) => {
    if (patch.topics) {
      const nextTopics = patch.topics;
      setCustomSubjectTopics((prev) => {
        localStorage.setItem(`study_os_subject_topics_${subjectId}`, JSON.stringify(nextTopics));
        const nextMap = { ...prev, [subjectId]: nextTopics };
        patchGlobalCloudState({ customSubjectTopics: nextMap }).catch(() => {});
        return nextMap;
      });
    }

    const isCustom = customSubjects.some((s) => s.id === subjectId);
    if (isCustom) {
      setCustomSubjects((prev) => {
        const updated = prev.map((s) => (s.id === subjectId ? { ...s, ...patch } : s));
        localStorage.setItem('study_os_custom_subjects', JSON.stringify(updated));
        patchGlobalCloudState({ customSubjects: updated }).catch(() => {});
        return updated;
      });
    } else {
      setSubjectOverrides((prev) => {
        const nextOverride = { ...(prev[subjectId] || {}), ...patch };
        const updated = { ...prev, [subjectId]: nextOverride };
        localStorage.setItem('study_os_subject_overrides', JSON.stringify(updated));
        patchGlobalCloudState({ subjectOverrides: updated }).catch(() => {});
        return updated;
      });
    }
  };

  const handleSaveSubjectTopics = (subjectId: string, nextTopics: Topic[]) => {
    setCustomSubjectTopics((prev) => {
      localStorage.setItem(`study_os_subject_topics_${subjectId}`, JSON.stringify(nextTopics));
      const nextMap = { ...prev, [subjectId]: nextTopics };
      patchGlobalCloudState({ customSubjectTopics: nextMap }).catch(() => {});
      return nextMap;
    });
    const isCustom = customSubjects.some((s) => s.id === subjectId);
    if (isCustom) {
      setCustomSubjects((prev) => {
        const updated = prev.map((s) => (s.id === subjectId ? { ...s, topics: nextTopics } : s));
        localStorage.setItem('study_os_custom_subjects', JSON.stringify(updated));
        patchGlobalCloudState({ customSubjects: updated }).catch(() => {});
        return updated;
      });
    }
  };

  const handleResetSubject = (subjectId: string) => {
    setSubjectOverrides((prev) => {
      const updated = { ...prev };
      delete updated[subjectId];
      localStorage.setItem('study_os_subject_overrides', JSON.stringify(updated));
      patchGlobalCloudState({ subjectOverrides: updated }).catch(() => {});
      return updated;
    });
    setCustomSubjectTopics((prev) => {
      const updated = { ...prev };
      delete updated[subjectId];
      localStorage.removeItem(`study_os_subject_topics_${subjectId}`);
      patchGlobalCloudState({ customSubjectTopics: updated }).catch(() => {});
      return updated;
    });
  };

  const handleDeleteSubject = (subjectId: string) => {
    setCustomSubjects((prev) => {
      const updated = prev.filter((s) => s.id !== subjectId);
      localStorage.setItem('study_os_custom_subjects', JSON.stringify(updated));
      patchGlobalCloudState({ customSubjects: updated }).catch(() => {});
      return updated;
    });
    localStorage.removeItem(`study_os_subject_topics_${subjectId}`);
    if (activeSubjectId === subjectId) {
      setActiveSubjectId(allSubjects[0]?.id || defaultSubjectId);
    }
  };

  // Navigation state: admins open global Admin Panel instead of student group dashboard
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (currentUser?.id) {
      if (currentUser.role === 'admin' || isSuperAdminEmail(currentUser.email, currentUser.name)) {
        return 'admin';
      }
      if (currentUser.role === 'teacher') {
        return 'teacher';
      }
    }
    return 'dashboard';
  });
  const [inSubjectView, setInSubjectView] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Helper to build initial pristine progress per subject
  const buildDefaultProgress = (): Record<string, StudentProgress> => {
    const result: Record<string, StudentProgress> = {};
    subjects.forEach((subj) => {
      const initialStatuses: Record<string, TopicStatus> = {};
      subj.topics.forEach((t, idx) => {
        if (idx === 0 || t.id.includes('intro') || t.prerequisites.length === 0) {
          initialStatuses[t.id] = 'in_progress';
        } else {
          initialStatuses[t.id] = 'locked';
        }
      });
      result[subj.id] = {
        topicStatuses: initialStatuses,
        grades: {}
      };
    });
    return result;
  };

  // Load progress scoped strictly to the authenticated user ID
  const loadUserProgressFromStorage = (userId: string): Record<string, StudentProgress> => {
    const defaultProg = buildDefaultProgress();
    if (!userId) return defaultProg;

    const result: Record<string, StudentProgress> = {};
    subjects.forEach((subj) => {
      const key = `study_os_progress_${userId}_${subj.id}`;
      const saved = localStorage.getItem(key);
      let prog = defaultProg[subj.id] || { topicStatuses: {}, grades: {} };
      if (saved) {
        try {
          prog = JSON.parse(saved);
        } catch (e) {
          console.error('Failed to parse progress for', subj.id, e);
        }
      }

      // Automatically apply group checkpoints for student accounts
      if (currentUser.role === 'student' && currentUser.group) {
        prog = applyGroupCheckpointsToProgress(currentUser.group, subj, prog);
      }

      result[subj.id] = prog;
    });
    return result;
  };

  // Student progress state scoped strictly to the current authenticated account
  const [allProgress, setAllProgress] = useState<Record<string, StudentProgress>>(() => {
    return loadUserProgressFromStorage(currentUser.id);
  });

  // Sync React states from localStorage after cloud hydration
  const hydrateStatesFromCloudData = (cloudState: any) => {
    if (!cloudState) return;
    if (Array.isArray(cloudState.customSubjects)) {
      setCustomSubjects(cloudState.customSubjects);
    }
    if (cloudState.subjectOverrides && typeof cloudState.subjectOverrides === 'object') {
      setSubjectOverrides(cloudState.subjectOverrides);
    }
    if (cloudState.customSubjectTopics && typeof cloudState.customSubjectTopics === 'object') {
      setCustomSubjectTopics(cloudState.customSubjectTopics);
    }
    if (Array.isArray(cloudState.scheduleItems)) {
      setScheduleItems(cloudState.scheduleItems);
    }
    window.dispatchEvent(new CustomEvent('study_os_groups_updated'));
    window.dispatchEvent(new CustomEvent('study_os_global_state_updated'));
  };

  // Bootstrap global cloud state & Realtime sync across all devices/users
  const [cloudBootstrapped, setCloudBootstrapped] = useState<boolean>(!isSupabaseConfigured());

  useEffect(() => {
    let isMounted = true;
    if (!isSupabaseConfigured()) {
      setCloudBootstrapped(true);
      return;
    }

    bootstrapCloudSync().then((cloudState) => {
      if (!isMounted) return;
      if (cloudState) {
        hydrateStatesFromCloudData(cloudState);
      }
      setCloudBootstrapped(true);
    });

    const unsubscribe = subscribeToRealtimeSync({
      onGlobalStateChange: async () => {
        const latest = await fetchGlobalCloudState();
        if (!latest || !isMounted) return;
        const cloudEpoch = Number(latest.progressResetEpoch || 0);
        const localEpoch = Number(localStorage.getItem(LAST_RESET_EPOCH_KEY) || 0);
        if (cloudEpoch > 0 && cloudEpoch !== localEpoch) {
          wipeLocalProgressCaches(cloudEpoch);
        }
        applyGlobalCloudStateToLocal(latest);
        hydrateStatesFromCloudData(latest);
        window.dispatchEvent(new CustomEvent('study_os_progress_updated'));
      },
      onProgressChange: () => {
        window.dispatchEvent(new CustomEvent('study_os_progress_updated'));
      },
      onPracticalsChange: () => {
        window.dispatchEvent(new CustomEvent('study_os_practical_submissions_updated'));
      },
      onProfilesChange: () => {
        window.dispatchEvent(new CustomEvent('study_os_profiles_updated'));
      }
    });

    const handleVisibilityOrFocus = async () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      const latest = await fetchGlobalCloudState();
      if (!latest || !isMounted) return;
      const cloudEpoch = Number(latest.progressResetEpoch || 0);
      const localEpoch = Number(localStorage.getItem(LAST_RESET_EPOCH_KEY) || 0);
      if (cloudEpoch > 0 && cloudEpoch !== localEpoch) {
        wipeLocalProgressCaches(cloudEpoch);
      }
      applyGlobalCloudStateToLocal(latest);
      hydrateStatesFromCloudData(latest);
      window.dispatchEvent(new CustomEvent('study_os_progress_updated'));
      window.dispatchEvent(new CustomEvent('study_os_practical_submissions_updated'));
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      isMounted = false;
      unsubscribe();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, []);

  // Whenever currentUser changes or cloud bootstrap completes: reload THEIR progress!
  useEffect(() => {
    if (!cloudBootstrapped) return;
    if (!currentUser.id) {
      setAllProgress(buildDefaultProgress());
      return;
    }

    // 1. Immediately load local progress for this user
    const localProg = loadUserProgressFromStorage(currentUser.id);
    setAllProgress(localProg);

    // 2. Fetch all progress records from Supabase cloud for this specific user
    if (isSupabaseConfigured()) {
      fetchAllUserProgressFromDb(currentUser.id).then((cloudProgress) => {
        if (cloudProgress && Object.keys(cloudProgress).length > 0) {
          setAllProgress((prev) => {
            const merged = { ...prev };
            subjects.forEach((subj) => {
              if (cloudProgress[subj.id] && Object.keys(cloudProgress[subj.id].topicStatuses).length > 0) {
                let prog = cloudProgress[subj.id];
                if (currentUser.role === 'student' && currentUser.group) {
                  prog = applyGroupCheckpointsToProgress(currentUser.group, subj, prog);
                }
                merged[subj.id] = prog;
                localStorage.setItem(`study_os_progress_${currentUser.id}_${subj.id}`, JSON.stringify(prog));
              }
            });
            return merged;
          });
        }
      });
    }
  }, [cloudBootstrapped, currentUser.id, currentUser.group, currentUser.role, subjects]);

  // Real-time synchronization when a teacher advances curriculum or grades
  useEffect(() => {
    const handleProgressUpdated = () => {
      if (!currentUser.id) return;
      setAllProgress(loadUserProgressFromStorage(currentUser.id));
      if (isSupabaseConfigured()) {
        fetchAllUserProgressFromDb(currentUser.id).then((cloudProgress) => {
          if (cloudProgress && Object.keys(cloudProgress).length > 0) {
            setAllProgress((prev) => {
              const merged = { ...prev };
              subjects.forEach((subj) => {
                if (cloudProgress[subj.id] && Object.keys(cloudProgress[subj.id].topicStatuses).length > 0) {
                  let prog = cloudProgress[subj.id];
                  if (currentUser.role === 'student' && currentUser.group) {
                    prog = applyGroupCheckpointsToProgress(currentUser.group, subj, prog);
                  }
                  merged[subj.id] = prog;
                  localStorage.setItem(`study_os_progress_${currentUser.id}_${subj.id}`, JSON.stringify(prog));
                }
              });
              return merged;
            });
          }
        });
      }
    };
    window.addEventListener('study_os_progress_updated', handleProgressUpdated);
    return () => window.removeEventListener('study_os_progress_updated', handleProgressUpdated);
  }, [currentUser.id, currentUser.group, currentUser.role, subjects]);

  // Current active subject model (already includes overrides & custom topics)
  const currentSubject: Subject = subjects.find(s => s.id === activeSubjectId) || getSubjectById(activeSubjectId) || subjects[0] || allSubjects[0];

  const currentProgress: StudentProgress = allProgress[currentSubject.id] || {
    topicStatuses: {},
    grades: {}
  };

  // Handle topic completion & auto-unlocking of subsequent branches
  const handleUpdateProgress = (
    topicId: string, 
    score: number,
    answers?: Record<number, number>,
    correctCount?: number,
    totalQuestions?: number
  ) => {
    setAllProgress((prevAll) => {
      const current = prevAll[currentSubject.id] || { topicStatuses: {}, grades: {} };
      const nextStatuses = { ...current.topicStatuses, [topicId]: 'completed' as TopicStatus };
      const nextGrades = {
        ...current.grades,
        [topicId]: {
          score,
          completedAt: new Date().toLocaleDateString('ru-RU')
        }
      };

      // Check which locked topics can now be unlocked
      currentSubject.topics.forEach((topic) => {
        if (nextStatuses[topic.id] === 'locked') {
          const allPrereqsMet = topic.prerequisites.every(
            (prereqId) => nextStatuses[prereqId] === 'completed'
          );
          if (allPrereqsMet) {
            nextStatuses[topic.id] = 'in_progress';
          }
        }
      });

      const updatedProgress: StudentProgress = {
        topicStatuses: nextStatuses,
        grades: nextGrades
      };

      // Save scoped to this user ID
      if (currentUser.id) {
        localStorage.setItem(`study_os_progress_${currentUser.id}_${currentSubject.id}`, JSON.stringify(updatedProgress));
      }

      // Sync to Supabase in background
      if (isSupabaseConfigured() && currentUser?.id) {
        syncProgressToDb(currentUser.id, currentSubject.id, updatedProgress);
      }

      return {
        ...prevAll,
        [currentSubject.id]: updatedProgress
      };
    });

    // Auto-sync into group journal if current user is a student
    if (currentUser?.id && currentUser.role === 'student' && currentUser.group) {
      const topicObj = currentSubject.topics.find(t => t.id === topicId);
      updateStudentTopicGrade(
        currentUser.id,
        currentUser.group,
        currentSubject.id,
        topicId,
        score,
        topicObj?.code,
        topicObj?.title,
        answers,
        correctCount,
        totalQuestions
      );
    }
  };

  // Admin: Save updated topic
  const handleSaveTopic = (updatedTopic: Topic) => {
    setCustomSubjectTopics((prev) => {
      const existing = prev[currentSubject.id] || currentSubject.topics;
      const nextTopics = existing.map((t) => (t.id === updatedTopic.id ? updatedTopic : t));
      localStorage.setItem(`study_os_subject_topics_${currentSubject.id}`, JSON.stringify(nextTopics));
      const nextMap = {
        ...prev,
        [currentSubject.id]: nextTopics
      };
      patchGlobalCloudState({ customSubjectTopics: nextMap }).catch(() => {});
      return nextMap;
    });
  };

  // Subject switching
  const handleSelectSubject = (subjectOrId: Subject | string) => {
    const id = typeof subjectOrId === 'string' ? subjectOrId : subjectOrId.id;
    setActiveSubjectId(id);
    localStorage.setItem('study_os_active_subject_id', id);
    setInSubjectView(true);
    setActiveTab('subjects');
  };

  // Role switching: strictly reserved for system administrator
  const handleSwitchRole = (role: UserRole) => {
    const isAllowed = isSuperAdminEmail(currentUser.email, currentUser.name) || currentUser.role === 'admin';
    if (!isAllowed) {
      console.warn('Unauthorized role switch attempt blocked');
      return;
    }

    const newUser: User = { ...currentUser, role };
    setCurrentUser(newUser);
    localStorage.setItem('study_os_user', JSON.stringify(newUser));
    if (role === 'student') {
      registerStudentInGroup(newUser);
    }
    if (isSupabaseConfigured() && newUser.id && !newUser.id.startsWith('usr-guest-')) {
      upsertProfile(newUser);
    }
    if (role === 'teacher') {
      setActiveTab('teacher');
      setInSubjectView(false);
    } else if (role === 'admin') {
      setActiveTab('admin');
      setInSubjectView(false);
    } else {
      setActiveTab('dashboard');
      setInSubjectView(false);
    }
  };

  // Direct Admin Status Activation via Secret Access Key
  const handleActivateAdminWithKey = (passkey: string): boolean => {
    const validKeys = [ADMIN_ACCESS_KEY, 'STUDY-OS-ADMIN-2026', 'ADMIN-2026', 'admin2026', 'studyosadmin'];
    const clean = passkey.trim();
    if (!validKeys.some(k => k.toLowerCase() === clean.toLowerCase())) {
      return false;
    }

    const upgradedUser: User = { ...currentUser, role: 'admin' };
    setCurrentUser(upgradedUser);
    localStorage.setItem('study_os_user', JSON.stringify(upgradedUser));
    saveUserRole(upgradedUser.id, 'admin', upgradedUser.email);
    
    if (isSupabaseConfigured() && upgradedUser.id && !upgradedUser.id.startsWith('usr-guest-')) {
      upsertProfile(upgradedUser);
      updateUserRoleInDb(upgradedUser.id, 'admin', upgradedUser.email);
    }
    
    setActiveTab('admin');
    setInSubjectView(false);
    return true;
  };

  // Authentication Login
  const handleLogin = (user: User) => {
    setCurrentUser(user);
    localStorage.setItem('study_os_user', JSON.stringify(user));
    if (user.role === 'student') {
      registerStudentInGroup(user);
    }
    if (user.role === 'teacher') {
      setActiveTab('teacher');
    } else if (user.role === 'admin') {
      setActiveTab('admin');
    } else {
      setActiveTab('dashboard');
    }
  };

  // Profile update (ФИО and details)
  const handleUpdateUser = async (updatedUser: User) => {
    setCurrentUser(updatedUser);
    localStorage.setItem('study_os_user', JSON.stringify(updatedUser));
    if (updatedUser.role === 'student') {
      registerStudentInGroup(updatedUser);
    }
    if (isSupabaseConfigured() && updatedUser.id) {
      await upsertProfile(updatedUser);
    }
  };

  // Logout
  const handleLogout = async () => {
    setIsInstitutionSwitcherOpen(false);
    if (isSupabaseConfigured()) {
      await signOutFromSupabase();
    }
    localStorage.removeItem('study_os_user');
    setCurrentUser(defaultGuestUser);
  };

  // Complete onboarding or institution/group switch
  const handleCompleteOnboarding = async (updatedUser: User) => {
    const wasOnboarding = Boolean(currentUser.needsOnboarding);
    setCurrentUser(updatedUser);
    setIsInstitutionSwitcherOpen(false);
    localStorage.setItem('study_os_user', JSON.stringify(updatedUser));
    if (updatedUser.role === 'student' && updatedUser.group) {
      registerStudentInGroup(updatedUser);
    }
    await completeOnboardingInSupabase(updatedUser);
    if (wasOnboarding) {
      if (updatedUser.role === 'teacher') {
        setActiveTab('teacher');
      } else if (updatedUser.role === 'admin') {
        setActiveTab('admin');
      } else {
        setActiveTab('dashboard');
      }
      setInSubjectView(false);
    }
  };

  // If user is not authenticated, show full-screen Auth Gate
  if (!currentUser.id) {
    return (
      <AuthScreen
        onLogin={handleLogin}
        isDarkMode={isDarkMode}
        setIsDarkMode={setIsDarkMode}
      />
    );
  }

  return (
    <div className="app-frame flex bg-canvas dark:bg-canvas text-ink dark:text-ink transition-colors duration-200 relative overflow-x-hidden w-full max-w-full">
      {/* Onboarding / Institution & Group Picker Modal */}
      {(currentUser.needsOnboarding || isInstitutionSwitcherOpen) && (
        <OnboardingModal
          user={currentUser}
          onComplete={handleCompleteOnboarding}
          onLogout={handleLogout}
          allowCancel={isInstitutionSwitcherOpen && !currentUser.needsOnboarding}
          onCancel={() => setIsInstitutionSwitcherOpen(false)}
        />
      )}
      {/* Persistent Left Sidebar (Desktop) */}
      <Sidebar
        activeTab={inSubjectView ? 'subjects' : activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          setInSubjectView(tab === 'subjects');
        }}
        currentUser={currentUser}
        groupName={currentUser.group}
        course={currentUser.course}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 w-full max-w-full pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-0 relative z-10 overflow-x-hidden">
        <Header subjects={subjects} onPick={handleSelectSubject}
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
          currentUser={currentUser}
          onOpenAuth={() => setIsAuthOpen(true)}
          onSwitchRole={handleSwitchRole}
          onLogout={handleLogout}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          isSuperAdmin={isSuperAdminEmail(currentUser.email, currentUser.name)}
          onOpenMobileMenu={() => setIsMobileDrawerOpen(true)}
          mobileTitle={
            activeTab === 'admin'
              ? 'Управление сайтом'
              : activeTab === 'teacher'
              ? 'Журнал групп'
              : inSubjectView || activeTab === 'subjects'
              ? currentSubject.shortTitle || currentSubject.title
              : activeTab === 'schedule'
              ? 'Расписание'
              : activeTab === 'labs'
              ? 'Практикум'
              : activeTab === 'tests'
              ? 'Тесты и ОКР'
              : activeTab === 'settings'
              ? 'Настройки'
              : 'Study OS'
          }
          mobileSubtitle={
            currentUser.role === 'admin'
              ? 'Весь сайт • Все учреждения'
              : currentUser.role === 'teacher'
              ? 'Преподаватель • Все группы'
              : `Группа ${currentUser.group || '37В'}`
          }
        />

        <MobileDrawer
          isOpen={isMobileDrawerOpen}
          onClose={() => setIsMobileDrawerOpen(false)}
          activeTab={inSubjectView ? 'subjects' : activeTab}
          setActiveTab={(tab) => {
            setActiveTab(tab);
            setInSubjectView(tab === 'subjects');
          }}
          currentUser={currentUser}
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
          onSwitchRole={handleSwitchRole}
          onOpenAuth={() => setIsAuthOpen(true)}
          onOpenInstitutionSwitcher={() => setIsInstitutionSwitcherOpen(true)}
          onLogout={handleLogout}
        />

        <main key={activeTab} className="flex-1 overflow-y-auto overflow-x-hidden w-full max-w-full">
          <React.Suspense fallback={<p className="p-6 text-muted" role="status">Загрузка раздела…</p>}>
          {activeTab === 'admin' && (isSuperAdminEmail(currentUser.email, currentUser.name) || currentUser.role === 'admin') ? (
            <AdminPanel
              currentUser={currentUser}
              allSubjects={subjects}
              onAddSubject={handleAddSubject}
              onUpdateSubject={handleUpdateSubject}
              onSaveSubjectTopics={handleSaveSubjectTopics}
              onResetSubject={handleResetSubject}
              subjectOverrides={subjectOverrides}
              customSubjectTopics={customSubjectTopics}
              onDeleteSubject={handleDeleteSubject}
              scheduleItems={scheduleItems}
              onUpdateSchedule={handleUpdateSchedule}
              onSwitchTab={(tab) => {
                setActiveTab(tab as NavTab);
                if (tab === 'subjects') setInSubjectView(true);
              }}
            />
          ) : (activeTab === 'teacher' && (currentUser.role === 'teacher' || currentUser.role === 'admin' || isSuperAdminEmail(currentUser.email, currentUser.name))) || (currentUser.role === 'teacher' && !inSubjectView && activeTab === 'dashboard') ? (
            <TeacherDashboard
              subject={currentSubject}
              currentUserGroup={currentUser.group}
              allSubjects={subjects}
              onSelectSubject={handleSelectSubject}
            />
          ) : inSubjectView || activeTab === 'subjects' ? (
            <SubjectDetail
              subject={currentSubject}
              progress={currentProgress}
              currentUser={currentUser}
              allSubjects={subjects}
              onSelectSubject={handleSelectSubject}
              onBack={() => {
                setInSubjectView(false);
                setActiveTab(currentUser.role === 'teacher' ? 'teacher' : currentUser.role === 'admin' ? 'admin' : 'dashboard');
              }}
              onUpdateProgress={handleUpdateProgress}
              onSaveTopic={handleSaveTopic}
            />
          ) : activeTab === 'schedule' ? (
            <ScheduleView
              currentUser={currentUser}
              allSubjects={subjects}
              scheduleItems={scheduleItems}
              onUpdateSchedule={handleUpdateSchedule}
            />
          ) : activeTab === 'labs' ? (
            <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
              <SubjectDetail
                subject={currentSubject}
                progress={currentProgress}
                currentUser={currentUser}
                allSubjects={subjects}
                onSelectSubject={handleSelectSubject}
                onBack={() => setActiveTab(currentUser.role === 'teacher' ? 'teacher' : currentUser.role === 'admin' ? 'admin' : 'dashboard')}
                onUpdateProgress={handleUpdateProgress}
                onSaveTopic={handleSaveTopic}
                initialViewMode="practicals"
              />
            </div>
          ) : activeTab === 'tests' ? (
            <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
              <SubjectDetail
                subject={currentSubject}
                progress={currentProgress}
                currentUser={currentUser}
                allSubjects={subjects}
                onSelectSubject={handleSelectSubject}
                onBack={() => setActiveTab(currentUser.role === 'teacher' ? 'teacher' : currentUser.role === 'admin' ? 'admin' : 'dashboard')}
                onUpdateProgress={handleUpdateProgress}
                onSaveTopic={handleSaveTopic}
                initialViewMode="tests"
              />
            </div>
          ) : activeTab === 'settings' ? (
            <SettingsView appearance={appearance}
              currentUser={currentUser}
              isDarkMode={isDarkMode}
              setIsDarkMode={setIsDarkMode}
              onOpenAuth={() => setIsAuthOpen(true)}
              onUpdateUser={handleUpdateUser}
              onSwitchRole={handleSwitchRole}
              onActivateAdmin={handleActivateAdminWithKey}
              onOpenInstitutionSwitcher={() => setIsInstitutionSwitcherOpen(true)}
              isSuperAdmin={isSuperAdminEmail(currentUser.email, currentUser.name)}
            />
          ) : (
            <Dashboard schedule={scheduleItems} onOpenLabs={()=>{setInSubjectView(false);setActiveTab("labs")}}
              subjects={subjects.map(s=>customSubjectTopics[s.id]?{...s,topics:customSubjectTopics[s.id]}:s)}
              allProgress={allProgress}
              currentUser={currentUser}
              onSelectSubject={handleSelectSubject}
              onOpenSubject={() => {
                setInSubjectView(true);
                setActiveTab('subjects');
              }}
              onOpenSchedule={() => setActiveTab('schedule')}
              onOpenTests={()=>{setInSubjectView(false);setActiveTab('tests')}}
              onOpenAdminPanel={() => {
                setActiveTab('admin');
                setInSubjectView(false);
              }}
            />
          )}
          </React.Suspense>
        </main>

        {/* Mobile Bottom Navigation */}
        <MobileNav
          activeTab={inSubjectView ? 'subjects' : activeTab}
          setActiveTab={(tab) => {
            setActiveTab(tab);
            setInSubjectView(tab === 'subjects');
          }}
          currentUser={currentUser}
        />
      </div>

      {/* Authentication & Profile Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onLogin={handleLogin}
        currentUser={currentUser}
      />
    </div>
  );
}
