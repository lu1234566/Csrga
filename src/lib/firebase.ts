import type { StudentRow } from './studentRegistration';
import { privateLinkMode } from './privateLink';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, initializeAuth, inMemoryPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signOut, type User } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getFirestore, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import type { AcademicMilestone, HubDataset, StaffRole, Student, SupportPlan, TimelineRecord, PeiRecord, HealthCareAlert } from '../types/pedagogical';

import { presentationMode } from './presentationMode';

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};
export const firebaseEnabled = !privateLinkMode && !presentationMode && env.VITE_ENABLE_INSTITUTIONAL_MODE === 'true'
  && Object.values(config).every(value => typeof value === 'string' && value.trim() !== '');
const app = firebaseEnabled ? initializeApp(config) : null;
export const auth = app ? initializeAuth(app, { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver }) : null;
export const db = app ? getFirestore(app, env.VITE_FIREBASE_DATABASE_ID || '(default)') : null;
const functions = app ? getFunctions(app, env.VITE_FIREBASE_FUNCTIONS_REGION || 'us-central1') : null;

// Only the local dev server with a demo project can connect to the emulators.
if (import.meta.env.DEV && env.VITE_FIREBASE_LOCAL_TEST === 'true') {
  if (window.location.hostname!=='127.0.0.1'||config.projectId!=='demo-mentoria360'||!auth||!db||!functions) {
    throw new Error('Configuração de teste local inválida.');
  }
  connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
  connectFirestoreEmulator(db,'127.0.0.1',8080);
  connectFunctionsEmulator(functions,'127.0.0.1',5002);
}


async function institutionRequest<T>(action:string, payload:Record<string,unknown>={}) {
  const user=auth?.currentUser;
  if(!user)throw new Error('Sessão institucional indisponível.');
  if(env.VITE_FIREBASE_TRANSPORT==='vercel'){
    const token=await user.getIdToken();
    const response=await fetch('/api/institutional',{
      method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},
      body:JSON.stringify({...payload,action}),
    });
    const answer=await response.json();
    if(!response.ok||!Object.hasOwn(answer,'result')){
      throw Object.assign(new Error('O servidor institucional não confirmou a operação.'),{
        code:'functions/'+(typeof answer?.error?.code==='string'?answer.error.code:'unavailable'),
      });
    }
    return answer.result as T;
  }
  if (!functions) throw new Error('Sessão institucional indisponível.');
  return (await httpsCallable<Record<string,unknown>, T>(functions,
    action==='register-students'?'registerInstitutionalStudents':'readInstitutional',
  )({...payload,action})).data;
}
const ask=<T>(action:string,studentId?:string)=>institutionRequest<T>(action,studentId?{studentId}:{});

export function getStaffSession() { return ask<{ role: StaffRole }>('session'); }
export function fetchInstitutionalDataset() { return ask<HubDataset>('dataset'); }
export function fetchInstitutionalPei(studentId: string) { return ask<PeiRecord | null>('pei', studentId); }
export function fetchInstitutionalDietaryExport() { return ask<HealthCareAlert[]>('dietary-export'); }
export function fetchInstitutionalCouncilExport() { return ask<TimelineRecord[]>('council-export'); }

export async function signInWithGoogleStaff(): Promise<User> {
  if (!auth) throw new Error('Firebase institucional não configurado.');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = import.meta.env.DEV && env.VITE_FIREBASE_LOCAL_TEST === 'true'
    ? await (await import('./localAuthFixture')).signInFixture(auth, provider)
    : await signInWithPopup(auth, provider);
  try {
    await getStaffSession();
    return result.user;
  } catch (error) {
    await signOut(auth);
    throw error;
  }
}

export async function signOutStaff(): Promise<void> {
  if (auth) await signOut(auth);
}

function writer(student: Student, record: { id: string; studentId: string; classCode: string }) {
  const user = auth?.currentUser;
  if (!db || !user) throw new Error('Sessão institucional indisponível.');
  if (record.studentId !== student.id || record.classCode !== student.classCode) throw new Error('Aluno ou turma incompatível.');
  return { db, user };
}

export async function persistTimelineRecord(student: Student, record: TimelineRecord, isNew = true): Promise<void> {
  const { db, user } = writer(student, record);
  const { id, ...data } = record;
  const ref = doc(db, 'timeline_records', id);
  if (!isNew) {
    const { followUpStatus, actionItems, followUpDate } = data;
    await updateDoc(ref, { followUpStatus, actionItems, followUpDate, updatedAt: serverTimestamp() });
  } else {
    await setDoc(ref, { ...data, authorUid: user.uid, authorName: (user.displayName || 'Equipe escolar').slice(0, 120), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  }
}

export async function persistMilestoneUpdate(student: Student, milestone: AcademicMilestone, isNew = false): Promise<void> {
  const { db, user } = writer(student, milestone);
  const { id, studentId, classCode, type, ...fields } = milestone;
  const ref = doc(db, 'academic_milestones', id);
  const payload = { ...fields, updatedByUid: user.uid, updatedAt: serverTimestamp() };
  if (isNew) await setDoc(ref, { ...payload, studentId, classCode, type, createdAt: serverTimestamp() });
  else await updateDoc(ref, payload);
}

export async function persistSupportUpdate(student: Student, plan: SupportPlan, isNew = false): Promise<void> {
  const { db, user } = writer(student, plan);
  const { id, studentId, classCode, subject, status } = plan;
  const ref = doc(db, 'support_plans', id);
  const payload = { status, updatedByUid: user.uid, updatedAt: serverTimestamp() };
  if (isNew) await setDoc(ref, { ...payload, studentId, classCode, subject, hasPei: false, createdAt: serverTimestamp() });
  else await updateDoc(ref, payload);
}

export function registerInstitutionalStudents(rows:StudentRow[],source:'manual'|'batch',requestId:string) {
  return institutionRequest<{count:number}>('register-students',{rows,source,requestId});
}
