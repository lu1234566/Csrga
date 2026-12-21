import { test, expect } from 'bun:test';
import { readPrivateBase } from './privateImport';

import { syntheticPrivateBase } from './syntheticPrivateFixture';
const wrap = (dataset: unknown, format = 'mentoria360-local-v2') => new File([JSON.stringify({format,dataset})],'sintetico.json');
test('imports an unassigned synthetic student, rejects ETL audit directly', async () => {
  expect((await readPrivateBase(wrap(syntheticPrivateBase()))).students[0].classCode).toBe('SEM_TURMA');
  await expect(readPrivateBase(wrap({}, 'audit'))).rejects.toThrow('Formato inválido');
});
test('rejects duplicates, unrelated resources, and non-Docs URL', async () => {
  const dataset = syntheticPrivateBase();
  await expect(readPrivateBase(wrap({...dataset,students:[...dataset.students,...dataset.students]}))).rejects.toThrow('duplicado');
  await expect(readPrivateBase(wrap({...dataset,sourceRows:[{sheet:'Demo',row:2,studentId:'other',fields:[]}]}))).rejects.toThrow('Linha de origem');
  await expect(readPrivateBase(wrap({...dataset,legacyLinks:[{studentId:'synthetic',googleDocUrl:'https://docs.google.com.example.test/document/d/sintetico'}]}))).rejects.toThrow('Link de documento');
});

test('document snapshot must correspond exactly to an existing link and student', async()=>{
  const dataset=syntheticPrivateBase();
  dataset.legacyLinks=[{id:'demo-link',studentId:'synthetic',classCode:'SEM_TURMA',category:'Conversa com Mentor',title:'Fictício',googleDocUrl:'https://docs.google.com/document/d/demo_doc/edit',migratedAt:''}];
  const snapshot={linkId:'demo-link',studentId:'synthetic',documentId:'demo_doc',checkedAt:'2026-12-15',status:'read' as const,identity:'title_match' as const,title:'Pessoa Fictícia',text:'Relato sintético',dateMentions:['03/12/2026'],hasContent:true};
  expect((await readPrivateBase(wrap({...dataset,documentSnapshots:[snapshot]}))).documentSnapshots?.[0].text).toBe('Relato sintético');
  await expect(readPrivateBase(wrap({...dataset,documentSnapshots:[{...snapshot,documentId:'different'}]}))).rejects.toThrow('sem vínculo');
  await expect(readPrivateBase(wrap({...dataset,documentSnapshots:[{...snapshot,status:'held'}]}))).rejects.toThrow('sem vínculo');
  await expect(readPrivateBase(wrap({...dataset,documentSnapshots:[snapshot,snapshot]}))).rejects.toThrow('sem vínculo');
});
