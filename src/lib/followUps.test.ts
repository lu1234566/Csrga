import { expect, test } from 'bun:test';
import { createPresentationDataset } from '../data/presentation';
import { ALL_OWNERS, NO_OWNER, countFollowUps, filterFollowUpRows, makeFollowUpRows } from './followUps';

const now=new Date('2026-12-15T02:30:00Z'); // Ainda é dia 14 em São Paulo.
test('classifica os prazos em São Paulo, não confunde autor e responsável e filtra acentos',()=>{
 const base=createPresentationDataset(now);
 const r=base.timelineRecords[0];
 base.timelineRecords.push(
   {...r,id:'sem-prazo',followUpOwner:'  Prof.   Alex Vale ',followUpDate:'',actionItems:'Outra ação'},
   {...r,id:'na-semana',followUpOwner:'Equipe',followUpDate:'2026-12-21'},
   {...r,id:'fora-da-semana',followUpOwner:'Equipe',followUpDate:'2026-12-22'},
   {...r,id:'fechado',followUpStatus:'resolvido'},
   {...r,id:'sem-acao',followUpDate:'',actionItems:''},
 );
 const rows=makeFollowUpRows(base,'coordenacao',now);
 expect(rows[0]?.record.id).toBe('demo-lia-followup');
 expect(countFollowUps(rows)).toEqual({late:1,today:1,week:2,later:1,undated:1});
 expect(filterFollowUpRows(rows,'owner:prof. alex vale','')).toHaveLength(3);
 expect(filterFollowUpRows(rows,NO_OWNER,'theo ipe')[0]?.record.authorName).toBe('Profa. Bia Prado');
 expect(filterFollowUpRows(rows,NO_OWNER,'theo ipe')[0]?.owner).toBe('');
 expect(filterFollowUpRows(rows,ALL_OWNERS,'2MIN1')).toHaveLength(2);
});

test('mantém sigilosos, ocorrências, transferidos e visão de eventos fora da fila',()=>{
 const base=createPresentationDataset(now);
 const r=base.timelineRecords[0];
 base.students[2].status='transferido';
 base.timelineRecords.push({...r,id:'inc',category:'incident'}, {...r,id:'restr',visibilityLevel:'restrito_coordenacao'},
   {...r,id:'mentoria',visibilityLevel:'mentoria'}, {...r,id:'prazo-invalido',followUpDate:'2026-02-31'});
 const all=makeFollowUpRows(base,'coordenacao',now);
 expect(all.map(x=>x.record.id)).not.toContain('inc');
 expect(all.map(x=>x.record.id)).not.toContain('restr');
 expect(all.map(x=>x.record.studentId)).not.toContain('demo-student-3');
 expect(all.find(x=>x.record.id==='prazo-invalido')?.bucket).toBe('undated');
 expect(makeFollowUpRows(base,'professor',now).map(x=>x.record.id)).not.toContain('mentoria');
 expect(makeFollowUpRows(base,'apoio_eventos',now)).toHaveLength(0);
});
