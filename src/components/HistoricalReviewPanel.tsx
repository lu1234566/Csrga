import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { HubDataset, MilestoneStatus, VisibilityLevel } from '../types/pedagogical';
import { candidatePending, historicalCandidates, historicalReadingBlocks, initialHistoryDraft, type HistoricalCandidate, type HistoryDraft } from '../lib/historicalReview';
import { MILESTONE_STATUS_LABELS, MILESTONE_TYPE_LABELS, TIMELINE_CATEGORY_LABELS } from '../lib/pedagogicalLogic';
import { classLabel, foldText } from '../lib/text';

type Props={dataset:HubDataset;studentId?:string;today:string;
  onSave:(candidateId:string,draft:HistoryDraft)=>Promise<string|null>};
const PAGE=20;
export function HistoricalReviewPanel({dataset,studentId,today,onSave}:Props){
  const all=useMemo(()=>historicalCandidates(dataset).filter(c=>!studentId||c.student.id===studentId),[dataset,studentId]);
  const [filter,setFilter]=useState<'pending'|'reviewed'|'all'>('pending');
  const [kind,setKind]=useState<'all'|'document'|'project'|'long'>('all');
  const [query,setQuery]=useState('');
  const [classCode,setClassCode]=useState('ALL');
  const [page,setPage]=useState(0);
  const [selected,setSelected]=useState('');
  const [notice,setNotice]=useState('');
  const editorRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(selected)editorRef.current?.scrollIntoView({block:'start',behavior:'smooth'});},[selected]);
  const pending=all.filter(candidatePending);
  const snapshots=(dataset.documentSnapshots??[]).filter(s=>!studentId||s.studentId===studentId);
  const empty=snapshots.filter(s=>s.status==='read'&&!s.hasContent).length;
  const visible=all.filter(c=>(filter==='all'||(filter==='pending'?candidatePending(c):!candidatePending(c)))&&
    (kind==='all'||kind===c.kind||(kind==='long'&&c.kind==='document'&&!initialHistoryDraft(c).summary))&&(classCode==='ALL'||c.student.classCode===classCode)&&
    (!query||foldText(c.student.fullName+' '+(c.kind==='document'?c.link.category:MILESTONE_TYPE_LABELS[c.type])).includes(foldText(query))));
  const current=all.find(c=>c.id===selected&&candidatePending(c));
  const maxPage=Math.max(0,Math.ceil(visible.length/PAGE)-1), currentPage=Math.min(page,maxPage);
  const select=(id:string)=>{setSelected(id);setNotice('');};
  return <section className="card stack" aria-label="Histórico importado">
    <div className="card-head"><div><h2>Histórico importado · revisão</h2>
      <p>Converta os registros de origem em resumos pedagógicos conferidos. Os documentos originais ficam intactos.</p></div></div>
    <div className="toolbar" aria-label="Resumo da revisão">
      <span className="status-pill">{pending.filter(c=>c.kind==='document').length} documentos pendentes</span>
      <span className="status-pill">{pending.filter(c=>c.kind==='project').length} projetos pendentes</span>
      <span className="status-pill">{all.length-pending.length} registrados ou já existentes</span>
      <span className="status-pill">{empty} modelos vazios (não migrados)</span>
    </div>
    <p className="item-meta">Uma entrada consolidada por documento, sem presumir que datas citadas são datas de atendimento. Se houver vários atendimentos, indique no resumo as datas conferidas, mantendo a data geral em branco. PEI, ocorrências e demais fontes sensíveis ficam restritos; nenhuma transcrição bruta entra em relatório familiar.</p>
    {notice&&<p role="status" className="muted-block">{notice}</p>}
    {current&&<div ref={editorRef}><ReviewEditor key={current.id} candidate={current} today={today} onCancel={()=>setSelected('')} onSave={async draft=>{
      const error=await onSave(current.id,draft);
      if(!error){setSelected('');setNotice('Revisão gravada. A lista será atualizada com a sincronização da base.');}
      return error;
    }}/></div>}
    <div className="toolbar">
      {!studentId&&<><label className="toolbar-field toolbar-grow"><span>Buscar estudante ou tipo</span><input type="search" value={query} placeholder="Nome ou categoria" onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
        <label className="toolbar-field"><span>Turma</span><select value={classCode} onChange={e=>{setClassCode(e.target.value);setPage(0);}}>
          <option value="ALL">Todas</option>{dataset.classes.map(c=><option key={c.id} value={c.code}>{classLabel(c.code)}</option>)}</select></label></>}
      <label className="toolbar-field"><span>Origem</span><select value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setPage(0);}}>
        <option value="all">Todas</option><option value="document">Documentos</option><option value="project">Projetos da planilha</option><option value="long">Documentos longos</option></select></label>
      <label className="toolbar-field"><span>Situação</span><select value={filter} onChange={e=>{setFilter(e.target.value as typeof filter);setPage(0);}}>
        <option value="pending">Pendentes</option><option value="reviewed">Registrados / existentes</option><option value="all">Todos</option></select></label>
    </div>
    <p className="item-meta">{visible.length} itens encontrados · página {currentPage+1} de {maxPage+1}</p>
    {!visible.length?<p className="muted-block">Nenhum item nesta seleção.</p>:<ul className="item-list">{visible.slice(currentPage*PAGE,(currentPage+1)*PAGE).map(c=><li key={c.id} className="milestone">
      <div className="min-w-0"><p className="item-text"><strong>{studentId?'':c.student.fullName+' · '}{c.kind==='document'?c.link.category:MILESTONE_TYPE_LABELS[c.type]}</strong></p>
        <p className="item-meta">{c.kind==='document'?(c.identityUncertain?'Vínculo pela planilha: identidade a conferir':'Nome localizado no título')+(c.restricted?' · Restrito':'')+' · '+(c.snapshot.dateMentions.length?'Datas citadas: '+c.snapshot.dateMentions.join(' · '):'Sem datas identificadas')
          :c.cell+' · '+(c.existing&&!c.reviewed?'Já há projeto deste tipo cadastrado':'Etapa de origem não confirmada')}</p>
        {c.kind==='project'&&<p className="item-text">{c.value}</p>}
      </div>
      {candidatePending(c)?<button className="btn btn-ghost btn-sm" type="button" onClick={()=>select(c.id)} aria-label={`Revisar ${c.kind==='document'?c.link.category:MILESTONE_TYPE_LABELS[c.type]} de ${c.student.fullName}`}>Revisar</button>:<span className="status-pill">Registrado</span>}
    </li>)}</ul>}
    {maxPage>0&&<div className="toolbar"><button type="button" className="btn btn-ghost btn-sm" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Anterior</button>
      <button type="button" className="btn btn-ghost btn-sm" disabled={currentPage===maxPage} onClick={()=>setPage(currentPage+1)}>Próxima</button></div>}
  </section>;
}

function ReviewEditor({candidate,today,onCancel,onSave}:{candidate:HistoricalCandidate;today:string;onCancel:()=>void;onSave:(draft:HistoryDraft)=>Promise<string|null>}){
  const [draft,setDraft]=useState(()=>initialHistoryDraft(candidate));
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const set=<K extends keyof HistoryDraft>(key:K,value:HistoryDraft[K])=>setDraft(d=>({...d,[key]:value}));
  const document=candidate.kind==='document'?candidate:null;
  const project=candidate.kind==='project'?candidate:null;
  const longBlocks=document&&!initialHistoryDraft(document).summary?historicalReadingBlocks(document.snapshot.text):[];
  const submit=async(e:FormEvent)=>{e.preventDefault();if(busy)return;setBusy(true);setError('');try{const result=await onSave(draft);if(result)setError(result);}catch{setError('Não foi possível concluir a gravação. Confira a conexão.');}finally{setBusy(false);}};
  return <section className="source-block stack" aria-label="Conferir origem selecionada">
    <h3 className="section-title">{candidate.student.fullName} · {document?document.link.category:project&&MILESTONE_TYPE_LABELS[project.type]}</h3>
    {document?<><p className="item-meta">Categoria sugerida: {TIMELINE_CATEGORY_LABELS[document.category]}. Datas citadas: {document.snapshot.dateMentions.join(' · ')||'não identificadas'}. Confira a identidade e o conteúdo no documento antes de promover.</p>
      <details className="doc-snapshot" open><summary>Transcrição da origem · não revisada</summary>
        <div className="doc-text">{document.snapshot.text}</div>
      </details><a className="btn btn-ghost btn-sm" href={document.link.googleDocUrl} target="_blank" rel="noopener noreferrer">Conferir documento original</a></>
      :project&&<div><p className="item-meta">{project.sheet} · {project.cell}</p><p className="item-text">{project.value}</p></div>}
    <form className="record-form" onSubmit={submit}>
      {document&&<p className="item-meta">O texto curto pode aparecer preenchido como rascunho de origem; revise e resuma antes de confirmar. Textos longos devem ser sintetizados sem corte automático.</p>}
      {longBlocks.length>0&&<details className="source-block"><summary>Blocos de leitura para apoiar a síntese ({longBlocks.length})</summary>
        <p className="item-meta">Todos os trechos vêm da transcrição, na ordem original. Leia o documento completo antes de selecionar; não são resumos nem registros aprovados.</p>
        <ul className="item-list">{longBlocks.map((block,i)=><li key={i} className="stack"><p className="item-meta">Trecho {i+1}</p><div className="doc-text">{block}</div>
         <button type="button" className="btn btn-secondary btn-sm" disabled={draft.summary.length+block.length+2>2500||draft.summary.includes(block)} onClick={()=>set('summary',[draft.summary.trim(),block].filter(Boolean).join('\n\n'))}>Adicionar trecho {i+1} ao rascunho</button></li>)}</ul>
      </details>}
      <label className="flex gap-2 items-start"><input type="checkbox" required checked={draft.identityConfirmed} onChange={e=>set('identityConfirmed',e.target.checked)}/> Confirmo que a origem pertence a este estudante.</label>
      <label className="field"><span>{document?'Resumo pedagógico revisado (não copie informações sensíveis para uso geral)':'Tema ou descrição do projeto revisado'}</span>
        <textarea required minLength={document?5:3} maxLength={2500} rows={5} value={draft.summary} onChange={e=>set('summary',e.target.value)} placeholder={document?'Descreva apenas o que foi conferido.':'Tema do projeto'}/></label>
      {document?<><div className="form-grid">
        <label className="field"><span>Data confirmada do relato</span><input type="date" max={today} value={draft.occurredAt} disabled={draft.unknownDate} onChange={e=>set('occurredAt',e.target.value)}/></label>
        <label className="field"><span>Visibilidade</span><select value={draft.visibility} disabled={document.restricted} onChange={e=>set('visibility',e.target.value as VisibilityLevel)}>
          <option value="mentoria">Mentoria e coordenação</option><option value="restrito_coordenacao">Restrito à coordenação</option>
          {!document.restricted&&<option value="geral">Geral (elegível à revisão familiar)</option>}</select></label>
      </div><label className="flex gap-2 items-start"><input type="checkbox" checked={draft.unknownDate} onChange={e=>setDraft(d=>({...d,unknownDate:e.target.checked,occurredAt:e.target.checked?'':d.occurredAt}))}/> Sem data confirmada (não conta como atendimento datado).</label>
      <label className="field"><span>Encaminhamento realmente acordado (opcional)</span><textarea maxLength={1200} rows={2} value={draft.actionItems} onChange={e=>set('actionItems',e.target.value)}/></label>
      <label className="field"><span>Prazo confirmado (opcional)</span><input type="date" value={draft.followUpDate} onChange={e=>set('followUpDate',e.target.value)}/></label></>
      :<label className="field"><span>Etapa confirmada</span><select value={draft.projectStatus} onChange={e=>set('projectStatus',e.target.value as MilestoneStatus)}>
        {Object.entries(MILESTONE_STATUS_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}
      <label className="flex gap-2 items-start"><input type="checkbox" required checked={draft.reviewed} onChange={e=>set('reviewed',e.target.checked)}/> {project?'Conferi o texto e confirmo que é adequado à ficha e aos relatórios pedagógicos, inclusive familiares.':draft.visibility==='geral'?'Conferi o resumo e confirmo que não contém informações sensíveis; poderá ser selecionado separadamente para uma pauta familiar.':'Conferi o resumo e a visibilidade selecionada; o texto original permanece preservado.'}</label>
      {error&&<p role="alert" className="text-danger">{error}</p>}
      <div className="toolbar"><button type="submit" className="btn btn-primary" disabled={busy}>{busy?'Confirmando no banco…':'Confirmar e registrar'}</button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onCancel}>Cancelar</button></div>
    </form>
  </section>;
}
