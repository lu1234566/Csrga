import { test, expect } from 'bun:test';
import { readPrivateBackup, readPrivateBase, serializeBackup } from './privateImport';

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

test('backup: same format, re-imports the base and the detailed records, rejects records of unknown students', async () => {
  const dataset = syntheticPrivateBase();
  const entry = { id:'e1', studentId:'synthetic', year:2026, moduleId:'enrollment', title:'Matrícula fictícia', status:'ativo', updatedAt:'2026-12-20', values:{ note:'ok' } };
  const json = serializeBackup(dataset, [entry], '2026-12-20T12:00:00.000Z');
  const back = await readPrivateBackup(new File([json], 'copia.json'));
  expect(back.dataset.students.map(s => s.id)).toEqual(dataset.students.map(s => s.id));
  expect(back.entries).toEqual([entry]);
  expect(JSON.parse(json).backup).toEqual({ exportedAt:'2026-12-20T12:00:00.000Z', students:dataset.students.length, entries:1 });
  // The vault import path reads the same file.
  expect((await readPrivateBase(new File([json], 'copia.json'))).students.length).toBe(dataset.students.length);
  // An import file without records still works, with no records.
  expect((await readPrivateBackup(wrap(dataset))).entries).toEqual([]);
  const orphan = serializeBackup(dataset, [{ ...entry, studentId:'outra-pessoa' }], '2026-12-20T12:00:00.000Z');
  await expect(readPrivateBackup(new File([orphan], 'copia.json'))).rejects.toThrow('Registros detalhados inválidos');
  await expect(readPrivateBackup(new File(['{'], 'copia.json'))).rejects.toThrow('JSON válido');
});
