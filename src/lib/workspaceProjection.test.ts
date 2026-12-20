import { expect, test } from 'bun:test';
import { generateSeedDataset2026 } from '../data/seed2026';
import type { WorkspaceEntry } from '../components/WorkspaceV2';
import { getTodayIso, schoolDateOffset } from './schoolDate';
import { projectWorkspace } from './workspaceProjection';

test('school date and default follow-up honor São Paulo across midnight and year end', () => {
  const moment = new Date('2027-01-01T01:30:00Z');
  expect(getTodayIso(moment)).toBe('2026-12-31');
  expect(schoolDateOffset(7, moment)).toBe('2027-01-07');
});

test('shared presentation uses V2 without mutating the base or treating no sessions as a rate', () => {
  const base = generateSeedDataset2026();
  const student = base.students[0];
  const values = {studentId:student.id,year:student.academicYear,updatedAt:'2026-01-01T10:00:00Z'};
  const entries:WorkspaceEntry[] = [
    {...values,id:'m',moduleId:'enrollment',status:'Ativo',title:'Matrícula fictícia',values:{classCode:'SEM_TURMA'}},
    {...values,id:'s',moduleId:'support',status:'Convocado',title:'Apoio fictício',values:{subject:'Física'}},
    {...values,id:'p',moduleId:'pp',status:'Concluído',title:'Projeto fictício',values:{supervisor:'Pessoa fictícia'}},
    {...values,id:'t',moduleId:'task',status:'Aberto',title:'Tarefa fictícia',values:{deadline:'2026-05-12'}},
  ];
  const view = projectWorkspace(base,entries,'coordenacao');
  expect(base.students[0].classCode).not.toBe('SEM_TURMA');
  expect(view.students[0].classCode).toBe('SEM_TURMA');
  expect(view.classes.find(c=>c.code==='SEM_TURMA')?.studentCount).toBe(1);
  expect(view.supportPlans.find(p=>p.id==='workspace:s')?.attendanceRecorded).toBe(false);
  expect(view.milestones.find(m=>m.id==='workspace:p')?.stageStatus).toBe('concluido');
  expect(view.timelineRecords.find(t=>t.id==='workspace:t')?.followUpDate).toBe('2026-05-12');

  entries.push({...values,id:'a',moduleId:'attendance',status:'Presente',title:'Sessão fictícia',values:{referral:'s'}});
  entries.push({...values,id:'b',moduleId:'attendance',status:'Cancelada',title:'Sessão cancelada',values:{referral:'s'}});
  expect(projectWorkspace(base,entries,'coordenacao').supportPlans.find(p=>p.id==='workspace:s')?.attendanceRate).toBe(100);
  const eventView=projectWorkspace(base,entries,'apoio_eventos');
  expect(eventView.timelineRecords.some(t=>t.id.startsWith('workspace:'))).toBe(false);
});

test('reunião realizada nos registros detalhados conta como último contato da categoria', () => {
  const base = generateSeedDataset2026();
  const student = base.students[0];
  const entries:WorkspaceEntry[] = [
    {id:'r',moduleId:'meeting',studentId:student.id,year:student.academicYear,updatedAt:'2026-01-01T10:00:00Z',status:'Realizada',title:'Reunião fictícia',values:{kind:'Família',date:'2026-04-02',notes:'Notas fictícias'}},
    {id:'a',moduleId:'meeting',studentId:student.id,year:student.academicYear,updatedAt:'2026-01-01T10:00:00Z',status:'Agendada',title:'Agendada',values:{kind:'Mentoria',date:'2026-04-03'}},
  ];
  const view = projectWorkspace(base,entries,'mentor');
  const projected = view.timelineRecords.filter(r=>r.id.startsWith('workspace:'));
  expect(projected.map(r=>[r.category,r.occurredAt,r.followUpStatus])).toEqual([['family_meeting','2026-04-02','resolvido']]);
  expect(projectWorkspace(base,entries,'professor').timelineRecords.some(r=>r.id==='workspace:r')).toBe(false);
});
