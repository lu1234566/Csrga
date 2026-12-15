import { useEffect, useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { openLinkSnapshot, parseLinkKey } from '../lib/privateLink';
import type { HubDataset } from '../types/pedagogical';

export function PrivateLinkGate({children}:{children:(dataset:HubDataset,close:()=>void)=>React.ReactNode}){
  const [state,setState]=useState<'loading'|'locked'|'error'|'open'>('loading');
  const [dataset,setDataset]=useState<HubDataset|null>(null);
  useEffect(()=>{
    let active=true;
    const secret=parseLinkKey(window.location.hash);
    // Clear the fragment immediately; reopening requires the original invitation.
    window.history.replaceState(null,'',window.location.pathname);
    if(!secret){setState('locked');return;}
    void openLinkSnapshot(secret).then(d=>{if(active){setDataset(d);setState('open');}}).catch(()=>{if(active)setState('error');}).finally(()=>secret.fill(0));
    return()=>{active=false;};
  },[]);
  const close=()=>{setDataset(null);setState('locked');};
  useEffect(()=>{
    if(state!=='open')return;
    const onPageHide=()=>close();
    const onPageShow=(event:PageTransitionEvent)=>{if(event.persisted)close();};
    window.addEventListener('pagehide',onPageHide);
    window.addEventListener('pageshow',onPageShow);
    return()=>{window.removeEventListener('pagehide',onPageHide);window.removeEventListener('pageshow',onPageShow);};
  },[state]);
  if(state==='open'&&dataset)return <>{children(dataset,close)}</>;
  return <main className="min-h-screen flex items-center justify-center bg-slate-50 p-5">
    <section className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
      <img className="w-20 h-20 object-contain mx-auto" src="/brand/positivo-internacional.jpg" alt="Colégio Positivo Internacional"/>
      <LockKeyhole className="mx-auto text-blue-800" size={28}/>
      <h1 className="text-xl font-semibold text-slate-900">Mentoria360 • Coordenação</h1>
      <p role="status" className="text-sm text-slate-600">{state==='loading'?'Abrindo a base cifrada neste dispositivo…':state==='error'?'Não foi possível abrir a base. Confira o link completo recebido da coordenação.':'Acesso restrito. Abra o link privado completo fornecido pela coordenação.'}</p>
      <p className="text-xs text-slate-500">Não compartilhe o endereço de convite fora da equipe autorizada.</p>
    </section>
  </main>;
}
