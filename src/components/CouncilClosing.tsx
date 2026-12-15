import { useState } from 'react';
import { CheckCircle2, PenLine, Plus } from 'lucide-react';
import { councilDueLabel, type CouncilDecisionDraft } from '../lib/councilDecision';
import { formatSchoolDate, schoolDateOffset } from '../lib/schoolDate';
import type { Student, TimelineRecord } from '../types/pedagogical';

const empty = (studentId:string):CouncilDecisionDraft=>({
  studentId,decision:'',action:'',owner:'',deadline:schoolDateOffset(7),term:'',subject:'',
});
const control = 'block w-full rounded-md border border-[#a9b7ac] bg-white px-2.5 py-2 text-sm text-slate-900';

export function CouncilClosing({students,decisions,canEdit,onSave,onResolve,privateMode}:{
  students:Student[]; decisions:TimelineRecord[]; canEdit:boolean; privateMode:boolean;
  onSave:(draft:CouncilDecisionDraft, existingId?:string)=>string|undefined;
  onResolve:(id:string)=>void;
}){
  const choices=students.filter(s=>s.status==='ativo').sort((a,b)=>a.fullName.localeCompare(b.fullName,'pt-BR'));
  const byId=new Map(students.map(s=>[s.id,s]));
  const [draft,setDraft]=useState<CouncilDecisionDraft|null>(null);
  const [editing,setEditing]=useState<string>();
  const [error,setError]=useState('');
  const [closed,setClosed]=useState(false);
  const visible=decisions.filter(r=>closed||r.followUpStatus!=='resolvido');
  const open=decisions.filter(r=>r.followUpStatus!=='resolvido').length;
  const edit = (r:TimelineRecord) => {
    setDraft({studentId:r.studentId,term:r.councilDecision?.term||'',subject:r.councilDecision?.subject||'',
      decision:r.summary,action:r.actionItems,owner:r.followUpOwner||'',deadline:r.followUpDate});
    setEditing(r.id);setError('');
  };
  const closeForm = () => {setDraft(null);setEditing(undefined);setError('');};
  const change = (value: Partial<CouncilDecisionDraft>) => { if(draft)setDraft({...draft,...value}); };
  return <section className="no-print px-5 py-5 border-b border-slate-200 bg-[#f5f4ec]" aria-label="Fechamento do conselho">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="font-semibold text-[#193c35]">Fechamento do conselho</h3>
        <p className="text-sm text-slate-700">O mesmo registro aparece no Caderno, na Ficha 360° e na pauta interna.</p></div>
      {canEdit&&!draft&&<button type="button" className="notebook-primary" disabled={!choices.length}
        onClick={()=>{setDraft(empty(choices[0]?.id||''));setEditing(undefined);setError('');}}>
        <Plus size={16} aria-hidden="true"/> Nova decisão
      </button>}
    </div>
    {canEdit&&draft&&<form className="rounded-lg border bg-white p-4 mt-4 space-y-3" aria-label={editing?'Editar decisão':'Registrar decisão do conselho'}
        onSubmit={e=>{
          e.preventDefault();const message=onSave(draft,editing);
          if(message)setError(message);else closeForm();
        }}>
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="text-xs font-semibold min-w-0">Estudante da decisão
          <select className={control} disabled={Boolean(editing)} required value={draft.studentId} onChange={e=>change({studentId:e.target.value})}>
            {choices.map(s=><option key={s.id} value={s.id}>{s.fullName}</option>)}
            {editing&&!choices.some(s=>s.id===draft.studentId)&&<option value={draft.studentId}>{byId.get(draft.studentId)?.fullName??'Estudante'}</option>}
          </select>
        </label>
        <label className="text-xs font-semibold">Trimestre da decisão
          <select className={control} required value={draft.term} onChange={e=>change({term:e.target.value})}>
            <option value="">Escolha</option><option value="1">1º trimestre</option><option value="2">2º trimestre</option><option value="3">3º trimestre</option>
          </select>
        </label>
        <label className="text-xs font-semibold">Disciplina (opcional)
          <input className={control} placeholder="Geral" maxLength={100} value={draft.subject} onChange={e=>change({subject:e.target.value})}/>
        </label>
      </div>
      <label className="block text-xs font-semibold">Decisão do conselho
        <textarea className={control} rows={2} required maxLength={600} value={draft.decision} onChange={e=>change({decision:e.target.value})}/>
      </label>
      <label className="block text-xs font-semibold">Próxima ação
        <textarea className={control} rows={2} required maxLength={320} value={draft.action} onChange={e=>change({action:e.target.value})}/>
      </label>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-xs font-semibold">Responsável pela ação
          <input className={control} required maxLength={100} value={draft.owner} onChange={e=>change({owner:e.target.value})}/>
        </label>
        <label className="text-xs font-semibold">Prazo da ação
          <input className={control} type="date" required value={draft.deadline} onChange={e=>change({deadline:e.target.value})}/>
        </label>
      </div>
      <p className="text-xs text-slate-600">Uso pedagógico interno. Registre a ação, sem incluir PEI, saúde ou detalhes sigilosos.
        {privateMode?' Ao terminar, salve as alterações no cofre.':' Na demonstração, os registros não são guardados ao fechar.'}
      </p>
      {error&&<p role="alert" className="text-xs text-red-800">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="notebook-primary">{editing?'Salvar edição':'Registrar decisão'}</button>
        <button type="button" className="notebook-secondary" onClick={closeForm}>Cancelar</button>
      </div>
    </form>}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs font-medium text-slate-700">{open} em aberto · {decisions.length-open} concluída(s)</p>
      {decisions.length>0&&<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={closed} onChange={e=>setClosed(e.target.checked)}/> Mostrar concluídas</label>}
    </div>
    {visible.length>0&&<ul className="mt-2 space-y-2">
      {visible.map(r=><li key={r.id} className="border border-[#d9d5c8] rounded-md py-3 px-3 bg-white">
        <p className="font-semibold text-sm">{byId.get(r.studentId)?.fullName??'Estudante'} · {councilDueLabel(r)}</p>
        <p className="text-sm whitespace-pre-wrap break-words">{r.actionItems}</p>
        <p className="text-xs text-slate-700 mt-1">{r.followUpOwner||'Responsável não informado'} · {r.followUpDate?formatSchoolDate(r.followUpDate):'Sem prazo'}</p>
        {canEdit&&r.followUpStatus!=='resolvido'&&<div className="flex flex-wrap gap-2 mt-2">
          <button type="button" className="notebook-secondary" onClick={()=>edit(r)}><PenLine size={14} aria-hidden="true"/> Editar decisão</button>
          <button type="button" className="notebook-secondary" onClick={()=>{onResolve(r.id);if(editing===r.id)closeForm();}}>
            <CheckCircle2 size={14} aria-hidden="true"/> Concluir decisão
          </button>
        </div>}
      </li>)}
    </ul>}
    {visible.length===0&&<p className="mt-2 text-sm text-slate-600">{decisions.length?'Nenhuma decisão em aberto.':'Nenhuma decisão registrada para esta turma.'}</p>}
  </section>;
}
