import { useRef, useState } from 'react';
import { Download, UserPlus, Upload, X } from 'lucide-react';
import type { Student, ClassCode } from '../types/pedagogical';
import { blankStudent, CLASS_CODES, validateStudentRows, type StudentInput, type StudentRow } from '../lib/studentRegistration';
import { readStudentSpreadsheet } from '../lib/studentSpreadsheet';
import { getTodayIso } from '../lib/schoolDate';

const inputClass='w-full rounded-lg border border-slate-300 px-3 py-2 bg-white text-sm';
type Props={students:Student[];classFilter:ClassCode|'ALL';mode:'demo'|'vault'|'invite'|'institutional';onRegister:(rows:StudentRow[],source:'manual'|'batch')=>string|null|Promise<string|null>};
export function StudentRegistration({students,classFilter,mode,onRegister}:Props){
  const initial=()=>blankStudent(getTodayIso().slice(0,4),classFilter==='ALL'?'':classFilter);
  const [tab,setTab]=useState<'manual'|'batch'|null>(null);
  const [draft,setDraft]=useState<StudentInput>(initial);
  const [rows,setRows]=useState<StudentRow[]>([]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const submittingRef=useRef(false);
  const [submitting,setSubmitting]=useState(false);
  const [notice,setNotice]=useState('');
  const checked=validateStudentRows(rows,students,'batch');
  const errors=checked.filter(r=>r.errors.length).length;
  const field=(key:keyof StudentInput,label:string,required=false)=><label className="block text-sm font-medium">{label}<input className={inputClass} required={required} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>;
  async function submit(records:StudentRow[],source:'manual'|'batch'){
    if(submittingRef.current)return;
    setError('');setNotice('');
    if(mode==='institutional'&&records.length>490){setError('O cadastro institucional aceita até 490 estudantes por lote. Divida o arquivo.');return;}
    submittingRef.current=true;setSubmitting(true);
    try {
      const failure=await onRegister(records,source);
      if(failure){setError(failure);return;}
      setNotice(records.length+' estudante(s) cadastrado(s). '+(mode==='institutional'?'Gravação confirmada no servidor.':mode==='vault'?'Salve as alterações no cofre.':'Disponíveis nesta sessão; não há gravação central.'));
      setRows([]);setDraft(initial());setTab(null);
    } catch { setError('Não foi possível confirmar o cadastro. Preserve os dados e tente novamente.'); }
    finally{submittingRef.current=false;setSubmitting(false);}
  }
  return <section className="rounded-xl bg-white border border-slate-200 p-4 mb-5 space-y-3" aria-label="Cadastro de estudantes">
    <div className="flex flex-wrap gap-2 items-center justify-between"><h2 className="font-semibold text-slate-900">Cadastro de estudantes</h2><div className="flex flex-wrap gap-2">
      <button type="button" className="rounded-lg bg-blue-800 text-white px-3 py-2 text-sm flex items-center gap-2" disabled={submitting} onClick={()=>{setTab('manual');setError('');setNotice('');}}><UserPlus size={16}/> Adicionar estudante</button>
      <button type="button" className="rounded-lg border border-blue-800 text-blue-800 px-3 py-2 text-sm flex items-center gap-2" disabled={submitting} onClick={()=>{setTab('batch');setError('');setNotice('');}}><Upload size={16}/> Importar lote</button>
    </div></div>
    {notice&&<p role="status" className="text-sm text-emerald-800">{notice}</p>}
    {tab&&<div className="border-t pt-4 space-y-3">
      <div className="flex justify-between items-center"><h3 className="font-medium">{tab==='manual'?'Novo estudante':'Importação de estudantes'}</h3><button type="button" aria-label="Fechar cadastro" className="p-2" disabled={submitting} onClick={()=>{setTab(null);setError('');setRows([]);}}><X size={18}/></button></div>
      <p className="text-xs text-slate-600">{mode==='invite'?'Atenção: nesta versão por convite, cadastros não são sincronizados e se perdem ao encerrar a sessão.':mode==='institutional'?'O servidor salva os cadastros da coordenação. Em outro dispositivo, use Atualizar lista institucional.':mode==='vault'?'Confirme o cadastro e salve no cofre local.':'Demonstração: use apenas informações fictícias.'}</p>
      {tab==='manual'&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();const records=[{line:1,input:draft}];const problems=validateStudentRows(records,students,'manual')[0].errors;if(problems.length){setError(problems.join(' '));return;}submit(records,'manual');}}>
        <div className="grid sm:grid-cols-2 gap-3">{field('name','Nome completo',true)}{field('ra','RA',true)}{field('email','E-mail institucional')}{field('year','Ano letivo',true)}
          <label className="text-sm font-medium">Turma<select aria-label="Turma" required className={inputClass} value={draft.classCode} onChange={e=>setDraft({...draft,classCode:e.target.value,stage:e.target.value==='1MIN1'?'MYP':e.target.value==='SEM_TURMA'?'':'DP'})}><option value="">Selecione</option>{CLASS_CODES.map(c=><option key={c}>{c}</option>)}</select></label>
          <label className="text-sm font-medium">Etapa<select aria-label="Etapa" className={inputClass} value={draft.stage} onChange={e=>setDraft({...draft,stage:e.target.value})}><option value="">Automática conforme turma</option><option>MYP</option><option>DP</option></select></label>
          <label className="text-sm font-medium">Status<select aria-label="Status" className={inputClass} value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}><option value="ativo">Ativo</option><option value="transferido">Transferido</option></select></label>
        </div>
        <details className="space-y-2"><summary className="cursor-pointer text-sm text-blue-800">Informações opcionais (separe os itens com |)</summary><div className="grid sm:grid-cols-3 gap-2">{field('interests','Áreas de interesse')}{field('clubs','Clubs')}{field('olympiads','Olimpíadas')}</div></details>
        <button type="submit" disabled={submitting} className="bg-blue-800 rounded-lg text-white px-4 py-2 text-sm">Confirmar cadastro</button>
      </form>}
      {tab==='batch'&&<div className="space-y-3">
        <a className="inline-flex items-center gap-2 text-sm text-blue-800 underline" href="/templates/Mentoria360_Modelo_Importacao_Alunos.xlsx" download><Download size={16}/> Baixar modelo Excel</a>
        <p className="text-sm text-slate-600">Preencha a aba Estudantes. Aceitamos Excel (.xlsx) e CSV UTF-8, até {mode==='institutional'?490:500} estudantes por arquivo. Nenhuma linha será importada se houver erro.</p>
        <label className="block text-sm font-medium">Selecionar planilha<input className="block w-full text-sm mt-1" type="file" accept=".xlsx,.csv" disabled={busy||submitting} onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setBusy(true);setRows([]);setError('');try{setRows(await readStudentSpreadsheet(file));}catch(err){setError(err instanceof Error?err.message:'Não foi possível ler o arquivo.');}finally{setBusy(false);e.target.value='';}}}/></label>
        {busy&&<p role="status">Lendo planilha…</p>}
        {!!rows.length&&<><div className="flex flex-wrap gap-3 text-sm"><strong>{rows.length} linhas</strong><span className="text-emerald-800">{rows.length-errors} válidas</span><span className="text-red-800">{errors} com pendências</span></div>
          <div className="max-h-80 overflow-auto space-y-2" aria-label="Prévia da importação">{checked.map(row=><div className="rounded border p-3 text-sm" key={row.line}><strong>Linha {row.line}: {row.student.fullName||'Sem nome'}</strong><p className="text-xs text-slate-600 break-words">{row.student.raCode} · {row.student.classCode} · {row.student.academicYear}</p>{row.errors.length>0?<ul className="text-xs text-red-800 list-disc pl-4">{row.errors.map(problem=><li key={problem}>{problem}</li>)}</ul>:<p className="text-xs text-emerald-800">Pronto para cadastrar</p>}</div>)}</div>
          <button type="button" disabled={errors>0||submitting} onClick={()=>submit(rows,'batch')} className="bg-blue-800 rounded-lg text-white px-4 py-2 text-sm disabled:opacity-50">Confirmar importação de {rows.length} estudantes</button>
        </>}
      </div>}
      {submitting&&<p role="status">Confirmando cadastro…</p>}
      {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
    </div>}
  </section>;
}
