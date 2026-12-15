import { CollegeOverview } from './CollegeOverview';
import { isValidSat } from '../lib/collegeCounseling';
import { canSeeManagedCouncilDecision } from '../lib/councilDecision';
import { getTodayIso } from '../lib/schoolDate';
import React, { useState } from 'react';
import type { StaffRole, Student } from '../types/pedagogical';

type Field = { key: string; label: string; type?: 'date' | 'textarea' | 'select'; options?: readonly string[]; optional?: boolean };
type Module = { id: string; title: string; roles: StaffRole[]; fields: Field[]; statuses: string[]; group: string };
const coord: StaffRole[] = ['coordenacao'];
const mentors: StaffRole[] = ['coordenacao','mentor'];
const teachers: StaffRole[] = ['coordenacao','mentor','professor'];
const f = (key: string, label: string, type?: Field['type'], options?: readonly string[], optional = false): Field => ({key,label,type,options,optional});
const flow = ['Não iniciado','Em andamento','Em atenção','Concluído'];
export const MODULES: Module[] = [
  {id:'enrollment', title:'Matrículas e histórico', group:'Gestão', roles:coord, statuses:['Ativo','Transferido','Formado','Arquivado'], fields:[f('classCode','Turma','select',['1MIN1','2MIN1','2MIN2','3MIN1','SEM_TURMA']),f('mentor','Mentor',undefined,undefined,true)]},
  {id:'task', title:'Encaminhamentos', group:'Gestão', roles:teachers, statuses:['Aberto','Em andamento','Resolvido'], fields:[f('owner','Responsável'),f('deadline','Prazo','date'),f('origin','Origem / ID do registro'),f('details','Ação','textarea')]},
  {id:'meeting', title:'Mentoria e reuniões', group:'Acompanhamento', roles:mentors, statuses:['Agendada','Realizada','Cancelada'], fields:[f('kind','Categoria','select',['Mentoria','Família','College','Coordenação']),f('date','Data','date'),f('participants','Participantes'),f('notes','Ata / devolutiva','textarea')]},
  {id:'incident', title:'Ocorrências (restrito)', group:'Acompanhamento', roles:coord, statuses:['Aberta','Em acompanhamento','Resolvida'], fields:[f('date','Data','date'),f('facts','Fatos observados','textarea'),f('owner','Responsável'),f('communication','Comunicação à família','textarea',undefined,true)]},
  {id:'support', title:'Indicações de apoio', group:'Acompanhamento', roles:teachers, statuses:['Convocado','Voluntário','Encerrado'], fields:[f('subject','Disciplina'),f('owner','Responsável'),f('reason','Motivo','textarea'),f('family','Família comunicada?','select',['Não informado','Sim','Não'])]},
  {id:'attendance', title:'Sessões e frequência', group:'Acompanhamento', roles:teachers, statuses:['Presente','Ausente','Justificada','Cancelada'], fields:[f('referral','ID da indicação'),f('date','Data da sessão','date'),f('notes','Evolução / observação','textarea',undefined,true)]},
  {id:'pei', title:'Planos individualizados (restrito)', group:'Acompanhamento', roles:coord, statuses:['Rascunho','Vigente','Em revisão','Arquivado'], fields:[f('owner','Responsáveis'),f('review','Próxima revisão','date'),f('strengths','Potencialidades','textarea'),f('barriers','Barreiras','textarea'),f('goals','Metas individualizadas','textarea'),f('evidence','Evidências e evolução','textarea',undefined,true)]},
  {id:'adaptation', title:'Adaptações pedagógicas', group:'Acompanhamento', roles:teachers, statuses:['Proposta','Vigente','Revisada'], fields:[f('subject','Disciplina'),f('strategy','Estratégia de ensino e avaliação','textarea'),f('review','Revisão','date'),f('ack','Ciência da equipe','textarea',undefined,true)]},
  {id:'council', title:'Conselho de Classe', group:'Acompanhamento', roles:teachers, statuses:['Preparação','Contribuição','Deliberação','Acompanhamento','Encerrado'], fields:[f('term','Trimestre','select',['1','2','3']),f('subject','Disciplina'),f('notes','Contribuições e decisões','textarea'),f('action','Próximo passo','textarea',undefined,true),f('owner','Responsável'),f('deadline','Prazo','date',undefined,true)]},
  {id:'care', title:'Restrições e cuidado (restrito)', group:'Acompanhamento', roles:coord, statuses:['A confirmar','Confirmado','Inativo'], fields:[f('kind','Tipo','select',['Alimentar','Alergia','Outro cuidado']),f('description','Orientação necessária','textarea'),f('review','Data de confirmação','date',undefined,true)]},
  {id:'college', title:'College Counseling', group:'IB e projetos', roles:mentors, statuses:['Interesse','Preparação','Enviada','Em análise','Oferta','Aceita','Recusada'], fields:[f('university','Universidade'),f('country','País'),f('course','Curso'),f('satTarget','SAT ideal',undefined,undefined,true),f('deadline','Prazo','date',undefined,true),f('requirements','Requisitos e HL/SL','textarea',undefined,true),f('documents','Documentação','textarea',undefined,true),f('offer','Oferta, bolsa e condições','textarea',undefined,true)]},
  {id:'pp', title:'Personal Project', group:'IB e projetos', roles:mentors, statuses:['Definição','Planejamento','Produto','Relatório','Apresentação','Concluído'], fields:[f('goal','Objetivo de aprendizagem'),f('product','Produto final'),f('criteria','Critérios de sucesso / ATL','textarea'),f('supervisor','Supervisor'),f('deadline','Prazo','date'),f('process','Diário de processo / evidências','textarea',undefined,true)]},
  {id:'cas', title:'CAS — experiências e reflexões', group:'IB e projetos', roles:mentors, statuses:flow, fields:[f('strand','Vertente','select',['Creativity','Activity','Service','CAS Project']),f('date','Data','date'),f('outcomes','Learning outcomes','textarea'),f('reflection','Reflexão / evidências','textarea'),f('supervisor','Supervisor')]},
  {id:'ee', title:'Extended Essay', group:'IB e projetos', roles:mentors, statuses:['Tema','Research question','Pesquisa','Rascunho','Revisão','Entrega','Concluído'], fields:[f('subject','Disciplina'),f('question','Research question'),f('supervisor','Supervisor'),f('deadline','Prazo','date'),f('reflection','Encontros / reflexões','textarea',undefined,true),f('references','Referências e versões','textarea',undefined,true)]},
  {id:'tokia', title:'TOK e Internal Assessments', group:'IB e projetos', roles:teachers, statuses:flow, fields:[f('kind','Tipo','select',['TOK','Internal Assessment']),f('subject','Disciplina'),f('deadline','Prazo','date'),f('supervisor','Responsável'),f('notes','Notas de acompanhamento','textarea',undefined,true)]},
  {id:'project', title:'Projetos gerais', group:'Atividades', roles:teachers, statuses:flow, fields:[f('owner','Responsável'),f('participants','Participantes / IDs','textarea',undefined,true),f('deadline','Prazo','date'),f('evidence','Etapas e evidências','textarea',undefined,true)]},
  {id:'club', title:'Clubs e extracurriculares', group:'Atividades', roles:teachers, statuses:['Inscrito','Ativo','Encerrado'], fields:[f('owner','Professor responsável'),f('leader','Liderança estudantil',undefined,undefined,true),f('schedule','Local e horário'),f('participation','Função / frequência / atividades','textarea',undefined,true),f('certificate','Certificado / relatório','textarea',undefined,true)]},
  {id:'olympiad', title:'Olimpíadas', group:'Atividades', roles:teachers, statuses:['Inscrito','Classificado','Resultado publicado','Encerrado'], fields:[f('edition','Edição e categoria'),f('phase','Etapa'),f('date','Data','date'),f('result','Resultado / premiação / certificado','textarea',undefined,true)]},
  {id:'resource', title:'Documentos e referências', group:'Gestão', roles:mentors, statuses:['A conferir','Validado','Arquivado'], fields:[f('category','Categoria'),f('url','URL HTTPS'),f('notes','Origem / observações','textarea',undefined,true)]},
];
export type WorkspaceEntry = {id:string; moduleId:string; studentId:string; year:number; title:string; status:string; values:Record<string,string>; updatedAt:string};
export function frequency(entries: WorkspaceEntry[], referralId:string) {
  const support=entries.find(e=>e.moduleId==='support'&&e.id===referralId);
  const sessions=entries.filter(e=>support&&e.studentId===support.studentId&&e.year===support.year&&e.moduleId==='attendance' && e.values.referral===referralId && ['Presente','Ausente','Justificada'].includes(e.status));
  const present=sessions.filter(e=>e.status==='Presente').length;
  return {present,total:sessions.length,rate:sessions.length?Math.round(present/sessions.length*100):null};
}
export function permitted(moduleId:string, role:StaffRole) {return MODULES.some(m=>m.id===moduleId && m.roles.includes(role));}
const inputClass='w-full rounded-lg border border-slate-300 bg-white p-2 text-sm';
export function WorkspaceV2({privateMode=false,linkMode=false,students,role,entries,onChange}:{privateMode?:boolean;linkMode?:boolean;students:Student[];role:StaffRole;entries:WorkspaceEntry[];onChange:React.Dispatch<React.SetStateAction<WorkspaceEntry[]>>}) {
  const allowed=MODULES.filter(m=>m.roles.includes(role));
  const [selected,setSelected]=useState('task');
  const [collegeTab,setCollegeTab]=useState<'overview'|'records'>('overview');
  const module=allowed.find(m=>m.id===selected) ?? allowed[0];
  const [year,setYear]=useState(() => Number(getTodayIso().slice(0, 4)));
  const [studentFilter,setStudentFilter]=useState('');
  const [query,setQuery]=useState('');
  const [draft,setDraft]=useState<WorkspaceEntry|null>(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const today=getTodayIso();
  if(!module)return null;
  const studentIds=new Set(students.map(s=>s.id));
  const all=entries.filter(e=>studentIds.has(e.studentId)&&permitted(e.moduleId,role)&&
    (e.values.councilActionVersion!=='1'||canSeeManagedCouncilDecision(role)));
  const visible=all.filter(e=>e.moduleId===module.id && e.year===year && (!studentFilter||e.studentId===studentFilter) && (!query||[e.title,e.status,...(e.moduleId==='college'?[e.values.university,e.values.country,e.values.course]:[]),students.find(s=>s.id===e.studentId)?.fullName].join(' ').toLowerCase().includes(query.toLowerCase())));
  const late=all.filter(e=>e.year===year&&e.values.deadline&&e.values.deadline<today&&!['Resolvido','Concluído','Encerrado','Aceita','Recusada','Entrega','Cancelada'].includes(e.status)).length;
  const start=(studentId=studentFilter)=>{setError('');setNotice('');if(module.id==='college')setCollegeTab('records');setDraft({id:crypto.randomUUID(),moduleId:module.id,studentId,year,title:'',status:module.statuses[0],values:{},updatedAt:''});};
  function save(event:React.FormEvent) {
    event.preventDefault();
    if(!draft||draft.moduleId!==module.id||!permitted(draft.moduleId,role)||draft.values.councilActionVersion==='1')return;
    if(!students.some(s=>s.id===draft.studentId)||!draft.title.trim()){setError('Selecione o estudante e informe o título.');return;}
    if(module.fields.some(field=>!field.optional&&!draft.values[field.key]?.trim())){setError('Preencha os campos obrigatórios.');return;}
    if(module.id==='enrollment'&&entries.some(e=>e.id!==draft.id&&e.moduleId==='enrollment'&&e.studentId===draft.studentId&&e.year===draft.year)){setError('Já existe matrícula neste ano. Edite o registro existente.');return;}
    if(module.id==='pp'&&students.find(s=>s.id===draft.studentId)?.programStage==='DP'&&!entries.some(e=>e.moduleId==='enrollment'&&e.studentId===draft.studentId&&e.year===draft.year&&e.values.classCode==='1MIN1')){setError('Confirme a matrícula MYP antes de registrar Personal Project.');return;}
    if(module.id==='attendance'){
      if(!entries.some(e=>e.moduleId==='support'&&e.id===draft.values.referral&&e.studentId===draft.studentId&&e.year===draft.year)){setError('Use o ID de uma indicação deste estudante e ano.');return;}
      if(entries.some(e=>e.id!==draft.id&&e.moduleId==='attendance'&&e.values.referral===draft.values.referral&&e.values.date===draft.values.date)){setError('Já existe registro nessa data para esta indicação.');return;}
    }
    if(module.id==='college'&&!isValidSat(draft.values.satTarget??'')){setError('O SAT ideal deve estar entre 400 e 1600, em múltiplos de 10.');return;}
    if(module.id==='resource'){try{if(new URL(draft.values.url).protocol!=='https:')throw Error();}catch{setError('Informe uma URL HTTPS válida.');return;}}
    const next={...draft,title:draft.title.trim(),updatedAt:new Date().toISOString()};
    onChange(prev=>[...prev.filter(e=>e.id!==next.id),next]);setDraft(null);setNotice(privateMode&&!linkMode?'Registro atualizado. Salve as alterações no cofre.':'Registro salvo somente nesta sessão.');
  }
  const promotion=(student:Student)=>{
    if(role!=='coordenacao')return;
    const previous=entries.find(e=>e.moduleId==='enrollment'&&e.studentId===student.id&&e.year===year-1);
    const previousClass=previous?.values.classCode??(student.academicYear===year-1?student.classCode:undefined);
    const nextClass=previousClass==='1MIN1'?'2MIN1':previousClass==='2MIN1'||previousClass==='2MIN2'?'3MIN1':undefined;
    if(!nextClass||entries.some(e=>e.moduleId==='enrollment'&&e.studentId===student.id&&e.year===year)){setNotice('Não há promoção aplicável ou a matrícula já existe.');return;}
    setDraft({id:crypto.randomUUID(),moduleId:'enrollment',studentId:student.id,year,title:'Matrícula '+year,status:'Ativo',values:{classCode:nextClass},updatedAt:''});
  };
  function exportCsv(){
    if(privateMode || !['enrollment','club','olympiad','project'].includes(module.id))return;
    const cell=(s:string)=>'"'+(/^[=+\-@\t\r\n]/.test(s.trimStart())?"'"+s:s).replaceAll('"','""')+'"';
    const rows=[['Estudante','Ano','Título','Status'],...visible.map(e=>[students.find(s=>s.id===e.studentId)?.fullName??'',String(e.year),e.title,e.status])];
    const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='demo-'+module.id+'-'+year+'.csv';a.click();URL.revokeObjectURL(url);
  }
  return <section className="space-y-5">
    <header><h1 className="text-2xl font-bold">Gestão pedagógica V2</h1><p className="text-sm text-slate-600">{linkMode ? 'Base real por convite. Alterações valem somente nesta sessão, sem sincronização.' : privateMode ? 'Sessão local com os nomes reais. Use Salvar alterações no topo para gravar no cofre local. Não há sincronização.' : 'Ambiente fictício. Registros do ano da matrícula aparecem também no painel e na Ficha 360°. Não insira dados reais. Alterações se perdem ao recarregar.'}</p></header>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{[['Ano',year],['Registros acessíveis',all.filter(e=>e.year===year).length],['Prazos vencidos',late]].map(([label,value])=><div key={label} className="rounded-xl border bg-white p-4"><div className="text-xs text-slate-500">{label}</div><strong className="text-xl">{value}</strong></div>)}</div>
    <div className="grid lg:grid-cols-[230px_1fr] gap-4">
      <nav className="rounded-xl border bg-white p-3 space-y-4" aria-label="Módulos V2">{Array.from(new Set(allowed.map(m=>m.group))).map(group=><div key={group}><div className="text-xs font-semibold text-slate-500 mb-2">{group}</div>{allowed.filter(m=>m.group===group).map(m=><button key={m.id} type="button" className={'block w-full text-left rounded p-2 text-sm '+(module.id===m.id?'bg-blue-100 text-blue-900':'hover:bg-slate-100')} onClick={()=>{setSelected(m.id);setDraft(null);setError('');setNotice('');}}>{m.title}</button>)}</div>)}</nav>
      <div className="rounded-xl border bg-white p-4 space-y-4 min-w-0">
        <div className="flex flex-wrap justify-between gap-2"><h2 className="text-lg font-semibold">{module.title}</h2><button className="rounded-lg bg-blue-700 text-white px-3 py-2 text-sm" onClick={()=>start()}>+ Novo registro</button></div>
        <div className="grid sm:grid-cols-3 gap-2"><label className="text-xs">Ano<select className={inputClass} value={year} onChange={e=>{setYear(Number(e.target.value));setDraft(null);}}>{Array.from({length:10},(_,i)=>Math.min(2026,year)+i).concat(year).filter((y,i,a)=>a.indexOf(y)===i).sort((a,b)=>a-b).map(y=><option key={y}>{y}</option>)}</select></label><label className="text-xs">Estudante<select className={inputClass} value={studentFilter} onChange={e=>{setStudentFilter(e.target.value);setDraft(null);}}><option value="">Todos</option>{students.map(s=><option value={s.id} key={s.id}>{s.fullName}</option>)}</select></label><label className="text-xs">Buscar<input className={inputClass} value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
        {module.id==='college'&&<div role="group" aria-label="Visualização College Counseling" className="flex gap-2 border-b border-slate-200 pb-2"><button type="button" aria-pressed={collegeTab==='overview'} className={'rounded-lg px-3 py-2 text-sm '+(collegeTab==='overview'?'bg-blue-100 text-blue-900 font-semibold':'text-slate-600')} onClick={()=>{setCollegeTab('overview');setDraft(null);setError('');}}>Overview</button><button type="button" aria-pressed={collegeTab==='records'} className={'rounded-lg px-3 py-2 text-sm '+(collegeTab==='records'?'bg-blue-100 text-blue-900 font-semibold':'text-slate-600')} onClick={()=>setCollegeTab('records')}>Candidaturas</button></div>}
        {module.id==='enrollment'&&studentFilter&&<div className="rounded bg-slate-50 p-3 text-sm"><strong>Histórico individual</strong>{students.filter(s=>s.id===studentFilter).map(s=><div key={s.id}>{s.academicYear} — {s.classCode} (base demonstrativa)</div>)}{entries.filter(e=>e.moduleId==='enrollment'&&e.studentId===studentFilter).sort((a,b)=>a.year-b.year).map(e=><div key={e.id}>{e.year} — {e.values.classCode} · {e.status}</div>)}<button className="text-blue-700 underline mt-2" onClick={()=>{const s=students.find(s=>s.id===studentFilter);if(s)promotion(s);}}>Preparar promoção para {year}</button></div>}
        {module.id==='support'&&<p className="text-xs text-slate-500">A frequência é calculada pelas sessões registradas, nunca pelo status da convocação. Ausências justificadas integram o denominador; canceladas não.</p>}
        {notice&&<p role="status" className="text-sm text-blue-800">{notice}</p>}
        {module.id==='college'&&collegeTab==='overview'&&<CollegeOverview key={year} students={students} entries={entries} year={year} role={role} query={query} studentFilter={studentFilter} onChange={onChange} onEdit={entry=>{setCollegeTab('records');setDraft({...entry,values:{...entry.values}});setError('');setNotice('');}} onAdd={start} onSaved={()=>setNotice('SAT atualizado. '+(privateMode&&!linkMode?'Salve as alterações no cofre.':'Alteração válida nesta sessão.'))}/>}
        {draft&&draft.moduleId===module.id&&<form onSubmit={save} className="rounded-lg border border-blue-200 bg-blue-50/40 p-4 space-y-3">
          <label className="block text-sm">Estudante<select required className={inputClass} value={draft.studentId} onChange={e=>setDraft({...draft,studentId:e.target.value})}><option value="">Selecione</option>{students.map(s=><option key={s.id} value={s.id}>{s.fullName}</option>)}</select></label>
          <label className="block text-sm">Título<input required maxLength={150} className={inputClass} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
          <label className="block text-sm">Status<select className={inputClass} value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}>{module.statuses.map(s=><option key={s}>{s}</option>)}</select></label>
          {module.fields.map(field=>{const value=draft.values[field.key]??'';const change=(v:string)=>setDraft({...draft,values:{...draft.values,[field.key]:v}});return <label key={field.key} className="block text-sm">{field.label}{field.optional?' (opcional)':''}{field.type==='textarea'?<textarea required={!field.optional} maxLength={2500} className={inputClass} value={value} onChange={e=>change(e.target.value)}/>:field.type==='select'?<select required={!field.optional} className={inputClass} value={value} onChange={e=>change(e.target.value)}><option value="">Selecione</option>{field.options?.map(o=><option key={o}>{o}</option>)}</select>:field.key==='referral'?<select required className={inputClass} value={value} onChange={e=>change(e.target.value)}><option value="">Selecione a indicação</option>{entries.filter(e=>e.moduleId==='support'&&e.studentId===draft.studentId&&e.year===draft.year).map(e=><option key={e.id} value={e.id}>{e.title} — {e.values.subject}</option>)}</select>:<input required={!field.optional} type={field.key==='satTarget'?'number':field.type==='date'?'date':'text'} min={field.key==='satTarget'?400:undefined} max={field.key==='satTarget'?1600:undefined} step={field.key==='satTarget'?10:undefined} maxLength={500} className={inputClass} value={value} onChange={e=>change(e.target.value)}/>}</label>;})}
          {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}<div className="flex gap-3"><button type="submit" className="rounded bg-blue-700 text-white px-4 py-2 text-sm">Salvar</button><button type="button" className="text-sm" onClick={()=>{setDraft(null);setError('');}}>Cancelar</button></div>
        </form>}
        {(module.id!=='college'||collegeTab==='records')&&<><div className="flex gap-3 flex-wrap">{!privateMode&&['enrollment','club','olympiad','project'].includes(module.id)&&<button className="text-sm text-blue-700 underline" onClick={exportCsv}>Exportar resumo CSV</button>}<span className="text-sm text-slate-500">{visible.length} registros</span></div>
        {!visible.length&&<p className="text-sm p-5 bg-slate-50 rounded">Nenhum registro neste filtro. Crie um registro para experimentar o fluxo.</p>}
        {visible.map(e=><article key={e.id} className="border rounded-lg p-3 space-y-2"><div className="flex justify-between gap-2"><div><strong>{e.title}</strong><p className="text-xs text-slate-500">{students.find(s=>s.id===e.studentId)?.fullName} · {e.status} · {e.year}</p></div><button disabled={e.values.councilActionVersion==='1'} title={e.values.councilActionVersion==='1'?'Edite no fechamento do conselho':undefined} className="text-blue-700 text-sm disabled:text-slate-500" onClick={()=>{setDraft({...e,values:{...e.values}});setError('');}}>{e.values.councilActionVersion==='1'?'Editar no conselho':'Editar'}</button></div><dl className="grid sm:grid-cols-2 gap-2">{module.fields.filter(f=>e.values[f.key]).map(f=><div key={f.key}><dt className="text-xs text-slate-500">{f.label}</dt><dd className="text-sm whitespace-pre-wrap break-words">{e.values[f.key]}</dd></div>)}</dl>{module.id==='support'&&(()=>{const a=frequency(entries,e.id);return <p className="text-sm font-medium">Frequência: {a.rate===null?'Sem sessões':a.rate+'% ('+a.present+'/'+a.total+')'}</p>;})()}<div className="text-xs text-slate-400 break-all">ID: {e.id}</div></article>)}</>}
      </div>
    </div>
  </section>;
}
