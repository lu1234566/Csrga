import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AcademicMilestone,
  AuditLog,
  StaffRole,
  Student,
  SupportPlan,
  TimelineRecord,
} from '../types/pedagogical';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

export async function signInWithGoogleStaff(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  const profilePath = `staff_profiles/${user.uid}`;
  const assignedRole: StaffRole =
    user.email === 'barcelar34@gmail.com' ? 'coordenacao' : 'apoio_eventos';

  try {
    await setDoc(
      doc(db, 'staff_profiles', user.uid),
      {
        uid: user.uid,
        displayName: (user.displayName || user.email || 'Equipe Escolar').slice(0, 120),
        email: (user.email || '').slice(0, 160),
        role: assignedRole,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Non-admin returning user may already have a profile; ignore merge conflict on immutable createdAt
  }
  return user;
}

export async function signOutStaff(): Promise<void> {
  await signOut(auth);
}

function buildStudentPayload(student: Student) {
  return {
    raCode: student.raCode.slice(0, 24),
    fullName: student.fullName.slice(0, 140),
    institutionalEmail: student.institutionalEmail.slice(0, 160),
    classCode: student.classCode,
    programStage: student.programStage,
    academicYear: student.academicYear,
    status: student.status,
    areasOfInterest: student.areasOfInterest.slice(0, 10),
    clubs: student.clubs.slice(0, 10),
    olympiads: student.olympiads.slice(0, 10),
    hasPei: student.hasPei,
    hasDietaryAlert: student.hasDietaryAlert,
    hasCareAlert: student.hasCareAlert,
    councilAlert: student.councilAlert,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function persistTimelineRecord(
  student: Student,
  record: TimelineRecord
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `timeline_records/${record.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'students', student.id), buildStudentPayload(student));
    batch.set(doc(db, 'timeline_records', record.id), {
      studentId: record.studentId,
      classCode: record.classCode,
      authorUid: user.uid,
      authorName: (user.displayName || record.authorName).slice(0, 120),
      category: record.category,
      occurredAt: record.occurredAt.slice(0, 32),
      summary: record.summary.slice(0, 2500),
      actionItems: record.actionItems.slice(0, 1200),
      followUpDate: record.followUpDate.slice(0, 32),
      followUpStatus: record.followUpStatus,
      visibilityLevel: record.visibilityLevel,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistMilestoneUpdate(
  student: Student,
  milestone: AcademicMilestone
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `academic_milestones/${milestone.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'students', student.id), buildStudentPayload(student));
    batch.set(doc(db, 'academic_milestones', milestone.id), {
      studentId: milestone.studentId,
      classCode: milestone.classCode,
      type: milestone.type,
      subjectArea: milestone.subjectArea.slice(0, 100),
      titleOrTopic: milestone.titleOrTopic.slice(0, 240),
      supervisorName: milestone.supervisorName.slice(0, 120),
      stageStatus: milestone.stageStatus,
      nextDeadline: milestone.nextDeadline.slice(0, 32),
      notes: milestone.notes.slice(0, 1000),
      updatedByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistSupportUpdate(
  student: Student,
  plan: SupportPlan
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `support_plans/${plan.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'students', student.id), buildStudentPayload(student));
    batch.set(doc(db, 'support_plans', plan.id), {
      studentId: plan.studentId,
      classCode: plan.classCode,
      subject: plan.subject.slice(0, 80),
      status: plan.status,
      hasPei: plan.hasPei,
      ...(plan.legacyDocUrl ? { legacyDocUrl: plan.legacyDocUrl.slice(0, 400) } : {}),
      updatedByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistAuditLog(entry: AuditLog): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `audit_logs/${entry.id}`;
  try {
    await setDoc(doc(db, 'audit_logs', entry.id), {
      actorUid: user.uid,
      actorName: (user.displayName || entry.actorName).slice(0, 120),
      actorRole: entry.actorRole,
      action: entry.action.slice(0, 80),
      targetType: entry.targetType.slice(0, 60),
      targetId: entry.targetId.slice(0, 128),
      details: entry.details.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface CloudOverlay {
  timelineRecords: TimelineRecord[];
  milestones: Partial<AcademicMilestone & { id: string }>[];
  supportPlans: Partial<SupportPlan & { id: string }>[];
  auditLogs: AuditLog[];
}

export async function fetchCloudOverlay(role: StaffRole): Promise<CloudOverlay> {
  const user = auth.currentUser;
  if (!user) {
    return { timelineRecords: [], milestones: [], supportPlans: [], auditLogs: [] };
  }

  const overlay: CloudOverlay = {
    timelineRecords: [],
    milestones: [],
    supportPlans: [],
    auditLogs: [],
  };

  if (role === 'apoio_eventos') {
    return overlay;
  }

  try {
    const tlSnap = await getDocs(query(collection(db, 'timeline_records'), limit(50)));
    tlSnap.forEach((d) => {
      const data = d.data();
      overlay.timelineRecords.push({
        id: d.id,
        studentId: String(data.studentId || ''),
        classCode: data.classCode,
        authorUid: String(data.authorUid || ''),
        authorName: String(data.authorName || ''),
        category: data.category,
        occurredAt: String(data.occurredAt || ''),
        summary: String(data.summary || ''),
        actionItems: String(data.actionItems || ''),
        followUpDate: String(data.followUpDate || ''),
        followUpStatus: data.followUpStatus,
        visibilityLevel: data.visibilityLevel,
      });
    });

    const msSnap = await getDocs(query(collection(db, 'academic_milestones'), limit(50)));
    msSnap.forEach((d) => {
      const data = d.data();
      overlay.milestones.push({
        id: d.id,
        stageStatus: data.stageStatus,
        titleOrTopic: data.titleOrTopic,
        notes: data.notes,
      });
    });

    const spSnap = await getDocs(query(collection(db, 'support_plans'), limit(50)));
    spSnap.forEach((d) => {
      const data = d.data();
      overlay.supportPlans.push({
        id: d.id,
        status: data.status,
      });
    });

    if (role === 'coordenacao') {
      const audSnap = await getDocs(query(collection(db, 'audit_logs'), limit(40)));
      audSnap.forEach((d) => {
        const data = d.data();
        overlay.auditLogs.push({
          id: d.id,
          actorUid: String(data.actorUid || ''),
          actorName: String(data.actorName || ''),
          actorRole: data.actorRole,
          action: String(data.action || ''),
          targetType: String(data.targetType || ''),
          targetId: String(data.targetId || ''),
          details: String(data.details || ''),
          timestamp: data.createdAt?.toDate
            ? data.createdAt.toDate().toISOString().slice(0, 16).replace('T', ' ')
            : 'Sincronizado',
        });
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'cloud_overlay');
  }

  return overlay;
}
