import {useEffect,useRef,useState,type FormEvent} from 'react';
import {auth,db} from '../lib/firebase';
import {backupCounts,decryptBackup,encryptBackup} from '../lib/sharedBackup';
import {captureBackup} from '../lib/sharedBackupFirebase';

export function SharedBackupPanel({blocked}:{blocked:boolean}){
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[verifyPassword,setVerifyPassword]=useState('');
 const [file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const make=async(e:FormEvent)=>{
  e.preventDefault();if(!db||!auth?.currentUser||blocked||busy)return;
  if(password.length<16||password!==confirm){setError('Use pelo menos 16 caracteres e confirme a senha.');return;}
  const user=auth.currentUser.uid;setBusy(true);setError('');setNotice('');
  try{
   const snapshot=await captureBackup(db,import.meta.env.VITE_FIREBASE_DATABASE_ID||'(default)');
   const encrypted=await encryptBackup(snapshot,password);
   await decryptBackup(encrypted,password); // Confere a capacidade de abrir antes de oferecer o arquivo.
   if(!active.current||auth.currentUser?.uid!==user)return;
   const url=URL.createObjectURL(new Blob([encrypted],{type:'application/json'}));
   const a=document.createElement('a');a.href=url;a.download='mentoria360-backup-'+snapshot.capturedAt.slice(0,10)+'-'+snapshot.capturedAt.slice(11,19).replaceAll(':','')+'.m360backup';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),10_000);
   setNotice('Cópia cifrada preparada: '+snapshot.documents.length+' documentos. Confirme que o arquivo foi salvo no local institucional autorizado e verifique-o abaixo.');
  }catch(e){if(active.current)setError(e instanceof Error&&!('code' in e)?e.message:'Não foi possível ler toda a base no servidor. Nenhum backup foi baixado.');}
  finally{if(active.current){setBusy(false);setPassword('');setConfirm('');}}
 };
 const verify=async(e:FormEvent)=>{
  e.preventDefault();if(!file||busy)return;setBusy(true);setError('');setNotice('');
  try{
   if(file.size>150_000_000)throw new Error('O arquivo excede 150 MB; solicite verificação técnica.');
   const s=await decryptBackup(await file.text(),verifyPassword), c=backupCounts(s);
   if(active.current)setNotice('Backup válido · '+s.projectId+' · '+new Date(s.capturedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})+' · '+c.students+' estudantes, '+c.audit_logs+' entradas de auditoria, '+s.documents.length+' documentos no total. Nenhum dado foi restaurado.');
  }catch(e){if(active.current)setError(e instanceof Error?e.message:'Não foi possível verificar o backup.');}
  finally{if(active.current){setBusy(false);setVerifyPassword('');}}
 };
 return <section className="card stack backup-panel" aria-label="Backup e recuperação">
  <div className="card-head"><div><h2>Backup e recuperação</h2><p>Cópia de segurança cifrada da base inteira, incluindo auditoria e lista de acesso. Faça semanalmente e antes de mudanças importantes.</p></div></div>
  <p className="notice">Combine uma pausa nas edições. O sistema lê o servidor duas vezes para detectar mudanças durante a cópia. Não substitui um snapshot transacional nem um backup automático.</p>
  {blocked&&<p className="notice">Aguarde o salvamento das alterações antes de gerar a cópia.</p>}
  <form className="record-form" onSubmit={make} aria-label="Gerar backup cifrado">
   <label className="field"><span>Senha exclusiva do backup (mínimo 16 caracteres)</span><input type="password" autoComplete="new-password" minLength={16} required value={password} onChange={e=>setPassword(e.target.value)}/></label>
   <label className="field"><span>Confirmar senha do backup</span><input type="password" autoComplete="new-password" required value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
   <button className="btn btn-primary" disabled={busy||blocked} type="submit">{busy?'Processando…':'Baixar backup cifrado'}</button>
  </form>
  <form className="record-form" onSubmit={verify} aria-label="Verificar backup">
   <h3 className="section-title">Verificar arquivo (sem restaurar)</h3>
   <label className="field"><span>Arquivo de backup cifrado</span><input type="file" required accept=".m360backup" onChange={e=>setFile(e.target.files?.[0]??null)}/></label>
   <label className="field"><span>Senha do arquivo</span><input type="password" autoComplete="off" required value={verifyPassword} onChange={e=>setVerifyPassword(e.target.value)}/></label>
   <button className="btn btn-secondary" disabled={busy||!file} type="submit">Verificar integridade</button>
  </form>
  {notice&&<p role="status" className="notice notice-ok">{notice}</p>}{error&&<p role="alert" className="notice notice-danger">{error}</p>}
  <p className="item-meta">O arquivo contém dados sensíveis mesmo cifrado. Guarde-o apenas no armazenamento aprovado pela escola, com senha separada. Sem a senha, não há recuperação. A restauração é técnica e deve ser ensaiada em uma base isolada.</p>
 </section>
}
