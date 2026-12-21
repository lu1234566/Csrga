import {describe,test,expect} from 'bun:test';
import {Timestamp} from 'firebase/firestore';
import {BACKUP_FORMAT,backupCounts,decryptBackup,encryptBackup,validateBackup,type BackupSnapshot} from './sharedBackup';
import {encodeBackupValue} from './sharedBackupFirebase';
const sample:BackupSnapshot={format:BACKUP_FORMAT,projectId:'demo-mentoria360',databaseId:'(default)',capturedAt:'2026-12-20T21:00:00Z',documents:[
 {path:'meta/dataset',data:{format:'mentoria360-shared-v1'}},{path:'students/fiction',data:{fullName:'Estudante Fictício'}},{path:'audit_logs/log',data:{_by:'abc'}},
 {path:'meta/sync_check',data:{sentAt:encodeBackupValue(new Timestamp(1780000000,123000000))}},{path:'staff/person@example.test',data:{active:true}}
]};
describe('backup cifrado',()=>{
 test('roundtrip, não expõe dados, inclui auditoria e acesso',async()=>{
  const encoded=await encryptBackup(sample,'frase de teste muito longa');
  expect(encoded).not.toContain('Estudante Fictício');expect(encoded).not.toContain('example.test');
  expect(await decryptBackup(encoded,'frase de teste muito longa')).toEqual(sample);
  expect(backupCounts(sample).audit_logs).toBe(1);expect(backupCounts(sample).staff).toBe(1);
  await expect(decryptBackup(encoded,'outra senha incorreta')).rejects.toThrow();
  const e=JSON.parse(encoded);e.ciphertext=(e.ciphertext[0]==='A'?'B':'A')+e.ciphertext.slice(1);
  await expect(decryptBackup(JSON.stringify(e),'frase de teste muito longa')).rejects.toThrow();
 });
 test('recusa coleção inesperada, duplicação, base sem marcador, senha curta',async()=>{
  expect(()=>validateBackup({...sample,documents:[...sample.documents,sample.documents[0]]})).toThrow();
  expect(()=>validateBackup({...sample,documents:[...sample.documents,{path:'other/x',data:{}}]})).toThrow();
  expect(()=>validateBackup({...sample,documents:sample.documents.slice(1)})).toThrow();
  await expect(encryptBackup(sample,'curta')).rejects.toThrow();
 });
 test('preserva carimbo de servidor e rejeita tipo desconhecido',()=>{
  expect(encodeBackupValue(new Timestamp(123,456))).toEqual({$mentoriaTimestamp:[123,456]});
  expect(()=>encodeBackupValue(new Date())).toThrow();
  expect(()=>encodeBackupValue({$mentoriaTimestamp:[1,1]})).toThrow();
 });
});
