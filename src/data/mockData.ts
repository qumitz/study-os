import {additionalSubjects} from './plan40';
import { CollegeGroup, Institution, StudentGradeRecord, User } from '../types';

export const DEFAULT_INSTITUTION_ID = 'inst-lida-college';

export const defaultInstitutions: Institution[] = [
  {
    id: DEFAULT_INSTITUTION_ID,
    name: 'Лидский колледж УО «ГрГУ им. Янки Купалы»',
    shortName: 'Лидский колледж Я. Купалы',
    city: 'г. Лида',
    description: 'Учреждение образования «Гродненский государственный университет имени Янки Купалы»'
  }
];

export const availableGroups: CollegeGroup[] = [
  {
    id: '37v',
    name: '37В',
    course: 3,
    specialty: 'ПОИТ / ТЭСВТ (Лидский колледж)',
    subjectIds: ['secbasics', 'pms', 'tesvt', 'network', 'pspi', 'mobile', 'cad', 'tsi', ...additionalSubjects.map(s => s.id)],
    institutionId: DEFAULT_INSTITUTION_ID
  }
];

export const initialUsers: Record<string, User> = {
  student: {
    id: 'usr-student-1',
    name: 'Алексей Иванов',
    email: 'a.ivanov@student.lidacollege.by',
    role: 'student',
    group: '37В',
    course: 3
  },
  teacher: {
    id: 'usr-teacher-1',
    name: 'Селедцов Александр Игоревич',
    email: 'a.seledtsov@lidacollege.by',
    role: 'teacher',
    group: '37В',
    course: 3
  },
  admin: {
    id: 'usr-admin-1',
    name: 'Администратор платформы',
    email: 'admin@studyos.by',
    role: 'admin',
    group: '37В',
    course: 3
  }
};

export const initialGroup37vStudents: StudentGradeRecord[] = [];

