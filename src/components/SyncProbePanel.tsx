import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

type Signal={email:string;at:string;uid:string};
/** Sinal isolado de teste. Nunca usa, cria ou modifica um cadastro escolar. */
export function SyncProbePanel(){
  const [signal,setSignal]=useState<Signal|null>(null);
  const [online,setOnline]=useState(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const uid=auth?.currentUser?.uid;
  useEffect(()=>{
    if(!db||!uid)return;
    return onSnapshot(doc(db,'meta','sync_check'),{includeMetadataChanges:true},snapshot=>{
      setOnline(!snapshot.metadata.fromCache&&!snapshot.metadata.hasPendingWrites);
      if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
      if(!snapshot.exists()){setSignal(null);return;}
      const d=snapshot.data();
      setSignal({email:typeof d.email==='string'?d.email:'Conta da coordenação',uid:typeof d._by==='string'?d._by:'',
        at:typeof d.sentAt?.toDate==='function'?d.sentAt.toDate().toISOString():''});
    },()=>{setOnline(false);setError('Não foi possível receber o sinal do banco. Confira o acesso e a conexão.');});
  },[uid]);
  const send=async()=>{
    const user=auth?.currentUser;if(!db||!user||pending)return;
    setPending(true);setError('');
    try{ await setDoc(doc(db,'meta','sync_check'),{email:user.email||'Conta da coordenação',sentAt:serverTimestamp(),_by:user.uid,_at:Date.now()*1000}); }
    catch{setError('O banco não confirmou o sinal de teste.');}
    finally{setPending(false);}
  };
  return <section className="source-block stack" aria-label="Teste de sincronização">
    <div><h3 className="section-title">Teste de sincronização da equipe</h3>
      <p className="item-meta">Duas pessoas devem abrir esta seção em contas diferentes. Envie um sinal de cada conta e confirme se a outra tela o recebe sem recarregar. Apenas um marcador técnico é atualizado; nenhum cadastro, nota ou histórico de estudante é alterado.</p></div>
    <p className="item-meta" role="status">{online?'Conectado ao servidor':'Aguardando confirmação do servidor'}{pending?' · enviando sinal…':''}</p>
    {signal?<p className="item-text" aria-live="polite">Último sinal confirmado: <strong>{signal.email}</strong>{signal.uid===uid?' (sua conta)':''}{signal.at?' · '+new Date(signal.at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):''}</p>
      :<p className="item-meta">Nenhum sinal confirmado nesta base.</p>}
    {error&&<p role="alert" className="notice notice-danger">{error}</p>}
    <button type="button" className="btn btn-secondary" disabled={pending||!online} onClick={()=>void send()}>Enviar sinal de teste</button>
  </section>;
}
