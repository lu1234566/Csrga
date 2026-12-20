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
const FINAL_STATUSES=['Resolvido','Concluído','Encerrado','Aceita','Recusada','Entrega','Cancelada'];
type WorkspaceProps={privateMode?:boolean;linkMode?:boolean;shared?:boolean;students:Student[];role:StaffRole;entries:WorkspaceEntry[];onChange:React.Dispatch<React.SetStateAction<WorkspaceEntry[]>>;compact?:boolean;fixedStudentId?:string};
export function WorkspaceV2({privateMode=false,linkMode=false,shared=false,students,role,entries,onChange,compact=false,fixedStudentId}:WorkspaceProps) {
  const allowed=MODULES.filter(m=>m.roles.includes(role));
  const [selected,setSelected]=useState(compact?'meeting':'task');
  const [collegeTab,setCollegeTab]=useState<'overview'|'records'>(fixedStudentId?'records':'overview');
  const module=allowed.find(m=>m.id===selected) ?? allowed[0];
  const thisYear=Number(getTodayIso().slice(0, 4));
  const [year,setYear]=useState(thisYear);
  const [studentFilterState,setStudentFilter]=useState('');
  const studentFilter=fixedStudentId??studentFilterState;
  const [query,setQuery]=useState('');
  const [draft,setDraft]=useState<WorkspaceEntry|null>(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const today=getTodayIso();
  if(!module)return <p className="muted-block">Seu perfil não tem registros detalhados.</p>;
  const studentIds=new Set(students.map(s=>s.id));
  const nameOf=(id:string)=>students.find(s=>s.id===id)?.fullName??'Estudante';
  const all=entries.filter(e=>studentIds.has(e.studentId)&&permitted(e.moduleId,role)&&
    (e.values.councilActionVersion!=='1'||canSeeManagedCouncilDecision(role)));
  const fold=(t:string)=>t.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  const visible=all.filter(e=>e.moduleId===module.id && e.year===year && (!studentFilter||e.studentId===studentFilter) && (!query||fold([e.title,e.status,...(e.moduleId==='college'?[e.values.university,e.values.country,e.values.course]:[]),nameOf(e.studentId)].join(' ')).includes(fold(query))))
    .sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  const scoped=all.filter(e=>e.year===year&&(!fixedStudentId||e.studentId===fixedStudentId));
  const late=scoped.filter(e=>e.values.deadline&&e.values.deadline<today&&!FINAL_STATUSES.includes(e.status)).length;
  const countFor=(id:string)=>scoped.filter(e=>e.moduleId===id).length;
  const years=[...new Set([thisYear-2,thisYear-1,thisYear,thisYear+1,year,...entries.map(e=>e.year)])].sort((a,b)=>a-b);
  const savedNote=shared?'Salvo na base compartilhada.':privateMode&&!linkMode?'Salve as alterações no cofre (botão no topo).':'Vale somente nesta sessão.';
  const start=(studentId=studentFilter)=>{setError('');setNotice('');if(module.id==='college')setCollegeTab('records');setDraft({id:crypto.randomUUID(),moduleId:module.id,studentId,year,title:'',status:module.statuses[0],values:{},updatedAt:''});};
  const choose=(id:string)=>{setSelected(id);setDraft(null);setError('');setNotice('');};
  function save(event:React.FormEvent) {
    event.preventDefault();
    if(!draft||draft.moduleId!==module.id||!permitted(draft.moduleId,role)||draft.values.councilActionVersion==='1')return;
    if(!students.some(s=>s.id===draft.studentId)||!draft.title.trim()){setError('Selecione o estudante e informe o título.');return;}
    const missing=module.fields.filter(field=>!field.optional&&!draft.values[field.key]?.trim()).map(field=>field.label);
    if(missing.length){setError('Preencha: '+missing.join(', ')+'.');return;}
    if(module.id==='enrollment'&&entries.some(e=>e.id!==draft.id&&e.moduleId==='enrollment'&&e.studentId===draft.studentId&&e.year===draft.year)){setError('Já existe matrícula neste ano. Edite o registro existente.');return;}
    if(module.id==='pp'&&students.find(s=>s.id===draft.studentId)?.programStage==='DP'&&!entries.some(e=>e.moduleId==='enrollment'&&e.studentId===draft.studentId&&e.year===draft.year&&e.values.classCode==='1MIN1')){setError('Confirme a matrícula MYP antes de registrar Personal Project.');return;}
    if(module.id==='attendance'){
      if(!entries.some(e=>e.moduleId==='support'&&e.id===draft.values.referral&&e.studentId===draft.studentId&&e.year===draft.year)){setError('Escolha uma indicação de apoio deste estudante e ano.');return;}
      if(entries.some(e=>e.id!==draft.id&&e.moduleId==='attendance'&&e.values.referral===draft.values.referral&&e.values.date===draft.values.date)){setError('Já existe registro nessa data para esta indicação.');return;}
    }
    if(module.id==='college'&&!isValidSat(draft.values.satTarget??'')){setError('O SAT ideal deve estar entre 400 e 1600, em múltiplos de 10.');return;}
    if(module.id==='resource'){try{if(new URL(draft.values.url).protocol!=='https:')throw Error();}catch{setError('Informe uma URL HTTPS válida.');return;}}
    const next={...draft,title:draft.title.trim(),updatedAt:new Date().toISOString()};
    onChange(prev=>[...prev.filter(e=>e.id!==next.id),next]);setDraft(null);setNotice('Registro salvo. '+savedNote);
  }
  function remove(entry:WorkspaceEntry){
    if(entry.values.councilActionVersion==='1')return;
    const usedBy=entries.filter(e=>e.moduleId==='attendance'&&e.values.referral===entry.id).length;
    if(!window.confirm(`Excluir "${entry.title}"?${usedBy?` As ${usedBy} sessão(ões) de frequência ligadas a esta indicação também serão excluídas.`:''} Esta ação não pode ser desfeita.`))return;
    onChange(prev=>prev.filter(e=>e.id!==entry.id&&!(e.moduleId==='attendance'&&e.values.referral===entry.id)));
    if(draft?.id===entry.id)setDraft(null);
    setNotice('Registro excluído. '+savedNote);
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
    const rows=[['Estudante','Ano','Título','Status'],...visible.map(e=>[nameOf(e.studentId),String(e.year),e.title,e.status])];
    const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='demo-'+module.id+'-'+year+'.csv';a.click();URL.revokeObjectURL(url);
  }
  const groups=Array.from(new Set(allowed.map(m=>m.group)));
  return <section className="stack workspace" aria-label="Registros detalhados">
    {!compact&&<header className="page-head"><div className="min-w-0"><h2 className="section-title">Registros detalhados</h2><p className="page-description">{shared ? 'Base compartilhada: cada registro é salvo para toda a coordenação.' : linkMode ? 'Base real por convite. Alterações valem somente nesta sessão.' : privateMode ? 'Base real no cofre local. Salve as alterações no topo.' : 'Demonstração: registros fictícios, perdidos ao recarregar.'} Os registros do ano letivo aparecem também na ficha e nos painéis.</p></div></header>}
    {compact&&<p className="field-hint">Matrículas, reuniões, apoios, PEI, projetos IB, college e atividades deste estudante. Reuniões marcadas como “Realizada” contam como último contato.</p>}
    {!compact&&<div className="stat-row stat-row-sm">{[['Ano letivo',year],['Registros acessíveis',scoped.length],['Prazos vencidos',late]].map(([label,value])=><div key={label} className="stat stat-static"><span className="stat-value">{value}</span><span className="stat-label">{label}</span></div>)}</div>}
    <div className="workspace-layout">
      <nav className="workspace-nav" aria-label="Tipos de registro">
        <label className="workspace-nav-select">Tipo de registro<select value={module.id} onChange={e=>choose(e.target.value)}>{groups.map(group=><optgroup key={group} label={group}>{allowed.filter(m=>m.group===group).map(m=><option key={m.id} value={m.id}>{m.title}{countFor(m.id)?` (${countFor(m.id)})`:''}</option>)}</optgroup>)}</select></label>
        <div className="workspace-nav-list">{groups.map(group=><div key={group}><p className="workspace-nav-group">{group}</p>{allowed.filter(m=>m.group===group).map(m=><button key={m.id} type="button" aria-current={module.id===m.id?'true':undefined} onClick={()=>choose(m.id)}><span>{m.title}</span>{countFor(m.id)>0&&<span className="count">{countFor(m.id)}</span>}</button>)}</div>)}</div>
      </nav>
      <div className="card workspace-main">
        <div className="card-head"><div><h2>{module.title}</h2>{module.id==='support'&&<p>A frequência vem das sessões registradas, nunca do status da convocação. Ausências justificadas contam no total; canceladas não.</p>}</div>
          <button type="button" className="btn btn-primary" onClick={()=>start()}>+ Novo registro</button></div>
        <div className="toolbar">
          <label className="toolbar-field">Ano<select value={year} onChange={e=>{setYear(Number(e.target.value));setDraft(null);}}>{years.map(y=><option key={y} value={y}>{y}</option>)}</select></label>
          {!fixedStudentId&&<label className="toolbar-field">Estudante<select value={studentFilter} onChange={e=>{setStudentFilter(e.target.value);setDraft(null);}}><option value="">Todos</option>{[...students].sort((a,b)=>a.fullName.localeCompare(b.fullName,'pt-BR')).map(s=><option value={s.id} key={s.id}>{s.fullName}</option>)}</select></label>}
          <label className="toolbar-field toolbar-grow">Buscar<input type="search" placeholder="Título, situação ou estudante" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        </div>
        {module.id==='college'&&!fixedStudentId&&<div role="group" aria-label="Visualização College Counseling" className="segmented"><button type="button" aria-pressed={collegeTab==='overview'} onClick={()=>{setCollegeTab('overview');setDraft(null);setError('');}}>Overview</button><button type="button" aria-pressed={collegeTab==='records'} onClick={()=>setCollegeTab('records')}>Candidaturas</button></div>}
        {module.id==='enrollment'&&studentFilter&&<div className="notice"><strong>Histórico de matrículas</strong>{students.filter(s=>s.id===studentFilter).map(s=><div key={s.id}>{s.academicYear} — {s.classCode} (cadastro)</div>)}{entries.filter(e=>e.moduleId==='enrollment'&&e.studentId===studentFilter).sort((a,b)=>a.year-b.year).map(e=><div key={e.id}>{e.year} — {e.values.classCode} · {e.status}</div>)}{role==='coordenacao'&&<button type="button" className="link-btn" onClick={()=>{const s=students.find(s=>s.id===studentFilter);if(s)promotion(s);}}>Preparar promoção para {year}</button>}</div>}
        {notice&&<p role="status" className="notice notice-ok">{notice}</p>}
        {module.id==='college'&&collegeTab==='overview'&&!fixedStudentId&&<CollegeOverview key={year} students={students} entries={entries} year={year} role={role} query={query} studentFilter={studentFilter} onChange={onChange} onEdit={entry=>{setCollegeTab('records');setDraft({...entry,values:{...entry.values}});setError('');setNotice('');}} onAdd={start} onSaved={()=>setNotice('SAT atualizado. '+savedNote)}/>}
        {draft&&draft.moduleId===module.id&&<form onSubmit={save} noValidate className="record-form workspace-form" aria-label={'Registro: '+module.title}>
          <div className="form-grid">
            {!fixedStudentId&&<div className="field"><label htmlFor="ws-student">Estudante<span className="field-required" aria-hidden="true"> *</span></label><select id="ws-student" required value={draft.studentId} onChange={e=>setDraft({...draft,studentId:e.target.value,values:{...draft.values,...(module.id==='attendance'?{referral:''}:{})}})}><option value="">Selecione</option>{[...students].sort((a,b)=>a.fullName.localeCompare(b.fullName,'pt-BR')).map(s=><option key={s.id} value={s.id}>{s.fullName}</option>)}</select></div>}
            <div className="field"><label htmlFor="ws-title">Título<span className="field-required" aria-hidden="true"> *</span></label><input id="ws-title" required maxLength={150} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></div>
            <div className="field"><label htmlFor="ws-status">Status</label><select id="ws-status" value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}>{module.statuses.map(s=><option key={s}>{s}</option>)}</select></div>
            {module.fields.map(field=>{const value=draft.values[field.key]??'';const fid='ws-'+field.key;const change=(v:string)=>setDraft({...draft,values:{...draft.values,[field.key]:v}});return <div key={field.key} className={'field'+(field.type==='textarea'?' field-wide':'')}><label htmlFor={fid}>{field.label}{field.optional?<span className="field-optional"> (opcional)</span>:<span className="field-required" aria-hidden="true"> *</span>}</label>{field.type==='textarea'?<textarea id={fid} rows={3} required={!field.optional} maxLength={2500} value={value} onChange={e=>change(e.target.value)}/>:field.type==='select'?<select id={fid} required={!field.optional} value={value} onChange={e=>change(e.target.value)}><option value="">Selecione</option>{field.options?.map(o=><option key={o}>{o}</option>)}</select>:field.key==='referral'?<select id={fid} required value={value} onChange={e=>change(e.target.value)}><option value="">{draft.studentId?'Selecione a indicação':'Escolha o estudante primeiro'}</option>{entries.filter(e=>e.moduleId==='support'&&e.studentId===draft.studentId&&e.year===draft.year).map(e=><option key={e.id} value={e.id}>{e.title} — {e.values.subject}</option>)}</select>:<input id={fid} required={!field.optional} type={field.key==='satTarget'?'number':field.type==='date'?'date':field.key==='url'?'url':'text'} min={field.key==='satTarget'?400:undefined} max={field.key==='satTarget'?1600:undefined} step={field.key==='satTarget'?10:undefined} maxLength={500} placeholder={field.key==='url'?'https://':undefined} value={value} onChange={e=>change(e.target.value)}/>}</div>;})}
          </div>
          {error&&<p role="alert" className="field-error">{error}</p>}
          <div className="form-actions"><button type="button" className="btn btn-secondary" onClick={()=>{setDraft(null);setError('');}}>Cancelar</button><button type="submit" className="btn btn-primary">Salvar</button></div>
        </form>}
        {(module.id!=='college'||collegeTab==='records'||fixedStudentId)&&<>
          <div className="toolbar"><span className="list-count">{visible.length} {visible.length===1?'registro':'registros'}</span>{!privateMode&&['enrollment','club','olympiad','project'].includes(module.id)&&<button type="button" className="link-btn" onClick={exportCsv}>Exportar resumo CSV</button>}</div>
          {!visible.length&&<p className="muted-block">Nenhum registro neste filtro.</p>}
          <ul className="item-list">{visible.map(e=><li key={e.id} className="ws-item">
            <div className="ws-item-head"><div className="min-w-0"><p className="item-text"><strong>{e.title}</strong></p><p className="item-meta">{fixedStudentId?'':nameOf(e.studentId)+' · '}{e.status} · {e.year}</p></div>
              <div className="ws-item-actions">{e.values.councilActionVersion==='1'?<span className="item-meta">Editar no Conselho</span>:<><button type="button" className="btn btn-ghost btn-sm" onClick={()=>{setDraft({...e,values:{...e.values}});setError('');}}>Editar</button><button type="button" className="btn btn-ghost btn-sm text-danger" onClick={()=>remove(e)}>Excluir</button></>}</div></div>
            <dl className="ws-fields">{module.fields.filter(f=>e.values[f.key]).map(f=><div key={f.key}><dt>{f.label}</dt><dd>{f.key==='referral'?(entries.find(x=>x.id===e.values[f.key])?.title??'Indicação removida'):e.values[f.key]}</dd></div>)}</dl>
            {module.id==='support'&&(()=>{const a=frequency(entries,e.id);return <p className="item-text"><strong>Frequência:</strong> {a.rate===null?'Sem sessões':a.rate+'% ('+a.present+'/'+a.total+')'}</p>;})()}
          </li>)}</ul></>}
      </div>
    </div>
  </section>;
}
