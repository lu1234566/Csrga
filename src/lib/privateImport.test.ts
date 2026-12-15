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
