import { test, expect } from 'bun:test';
import { syntheticPrivateBase } from './syntheticPrivateFixture';
import { buildMeetingReport } from './meetingReport';
import { canReadSnapshot, documentSnapshot } from './documentSnapshots';

test('transcrição não revisada só aparece no relatório integral local da coordenação',()=>{
  const d=syntheticPrivateBase();
  d.sourceInfo!.sourcePolicy='separated-v1';
  const student=d.students[0];
  const link={id:'demo-link',studentId:student.id,classCode:student.classCode,category:'Conversa com Mentor' as const,title:'Fictício',googleDocUrl:'https://docs.google.com/document/d/demo_doc/edit',migratedAt:''};
  d.legacyLinks=[link];
  d.documentSnapshots=[{linkId:link.id,studentId:student.id,documentId:'demo_doc',checkedAt:'2026-12-15',status:'read',identity:'title_match',title:'Pessoa Fictícia',text:'TEXTO BRUTO SINTÉTICO',dateMentions:['03/12/2026'],hasContent:true}];
  expect(documentSnapshot(d,link)?.text).toContain('TEXTO BRUTO');
  expect(documentSnapshot(d,{...link,googleDocUrl:'https://docs.google.com/document/d/different/edit'})).toBeUndefined();
  expect(canReadSnapshot('coordenacao',d,'localhost')).toBe(true);
  expect(canReadSnapshot('mentor',d,'localhost')).toBe(false);
  expect(canReadSnapshot('coordenacao',d,'site.example')).toBe(false);
  const args={dataset:d,student,role:'coordenacao' as const,period:{from:'',to:''},hostname:'localhost'};
  expect(JSON.stringify(buildMeetingReport({...args,audience:'source'}))).toContain('TEXTO BRUTO');
  expect(JSON.stringify(buildMeetingReport({...args,audience:'source'}))).toContain('03/12/2026');
  expect(JSON.stringify(buildMeetingReport({...args,audience:'staff'}))).not.toContain('TEXTO BRUTO');
  expect(JSON.stringify(buildMeetingReport({...args,audience:'family'}))).not.toContain('TEXTO BRUTO');
});
