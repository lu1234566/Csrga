import { expect, test } from 'bun:test';
import { createPresentationDataset } from '../data/presentation';
import { makeCouncilEntry, councilDueLabel, lessonsForCouncil } from './councilDecision';
import { projectWorkspace } from './workspaceProjection';

const date=new Date('2026-12-15T12:00:00Z');
const draft={studentId:'demo-student-3',decision:' Revisar a pergunta de pesquisa ',action:' Marcar devolutiva ',owner:' Equipe de mentoria ',deadline:'2026-12-16',term:'3',subject:''};
const opts={id:'decision-test',year:2026,author:'Coordenação demo',now:date};

test('valida decisão e prazo reais, guarda autor separado do responsável',()=>{
 const created=makeCouncilEntry(draft,opts);
 expect(created.values.action).toBe('Marcar devolutiva');
 expect(created.values.owner).toBe('Equipe de mentoria');
 expect(created.values.recordedBy).toBe('Coordenação demo');
 expect(created.values.decidedOn).toBe('2026-12-15');
 expect(created.values.subject).toBe('Geral');
 for(const invalid of [{deadline:'2026-02-31'},{owner:'  '},{term:'4'},{action:''}]){
  expect(()=>makeCouncilEntry({...draft,...invalid},opts)).toThrow();
 }
});

test('a mesma decisão vai à pauta; editar conserva ID, data e autor, sem convocar apoio',()=>{
 const dataset=createPresentationDataset(date);
 const old=makeCouncilEntry(draft,opts);
 const edited=makeCouncilEntry({...draft,owner:'Nova equipe'}, {...opts,id:'não-utilizado',author:'Outro autor',now:new Date('2026-12-19T14:00:00Z'),existing:old});
 const view=projectWorkspace(dataset,[edited],'coordenacao');
 const rec=lessonsForCouncil(view,'2MIN1','coordenacao')[0];
 expect(rec.id).toBe('workspace:decision-test');
 expect(rec.occurredAt).toBe('2026-12-15');
 expect(rec.followUpOwner).toBe('Nova equipe');
 expect(rec.authorName).toBe('Coordenação demo');
 expect(rec.visibilityLevel).toBe('mentoria');
 expect(lessonsForCouncil(view,'2MIN1','professor')).toHaveLength(0);
 expect(projectWorkspace(dataset,[edited],'professor').timelineRecords.some(r=>r.id===rec.id)).toBeFalse();
 expect(view.students.find(s=>s.id===draft.studentId)?.councilAlert).toBeFalse();
 expect(councilDueLabel(rec,'2026-12-19')).toBe('Prazo vencido');
 expect(councilDueLabel({...rec,followUpStatus:'resolvido'},'2026-12-19')).toBe('Concluída');
 expect(()=>makeCouncilEntry(draft,{...opts,existing:{...old,status:'Encerrado'}})).toThrow();
});
