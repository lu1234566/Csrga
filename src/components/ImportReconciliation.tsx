import { useMemo, useState } from 'react';
import { ClipboardCheck, ExternalLink, FileSpreadsheet, Printer } from 'lucide-react';
import type { HubDataset } from '../types/pedagogical';
import type { WorkspaceEntry } from './WorkspaceV2';
import { checkStatusLabels, reconciliationSummary, reviewLinks, type DocCheckInput, type DocCheckStatus } from '../lib/reconciliation';
import { formatSchoolDate, getTodayIso } from '../lib/schoolDate';

interface Props { dataset:HubDataset; entries:WorkspaceEntry[]; onCheck:(input:DocCheckInput)=>void }
const PAGE = 16;
const labels:Record<string,string> = {
  document_name_mismatch:'O rótulo do vínculo menciona outro estudante.',
  missing_class:'A turma não foi identificada na origem.',
  missing_mailto:'O e-mail da origem está ausente ou não tem vínculo válido.',
  orphan_row:'Linha com dados, mas sem estudante identificado.',
  comment_requires_review:'Comentário que precisa de revisão humana.',
  taxonomy_alias:'Variação do cabeçalho que precisa de revisão.',
  college_text_or_missing_link:'Há texto no campo College Meetings, mas sem vínculo documental.',
  populated_extra_column:'Coluna extra preenchida.',
  header_requires_review:'Cabeçalho de identificação fora do padrão.',
  invalid_date:'Data ou prazo inválido.',
  formula_requires_review:'Célula com fórmula que precisa de revisão.',
};
const fold = (s:string)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR').trim();
const cx = 'min-w-0 rounded border border-slate-300 bg-white p-2 text-sm';
const num=(n?:number)=>n===undefined?'Não disponível':n.toLocaleString('pt-BR');

export function ImportReconciliation({dataset,entries,onCheck}:Props){
  const [view,setView]=useState<'summary'|'review'|'access'>('summary');
  const [review,setReview]=useState('pending');
  const [linkStatus,setLinkStatus]=useState<'all'|DocCheckStatus>('all');
  const [query,setQuery]=useState('');
  const [limit,setLimit]=useState(PAGE);
  const local=dataset.sourceMode==='local';
  const rows=useMemo(()=>reviewLinks(dataset,entries),[dataset,entries]);
  const m=reconciliationSummary(dataset,rows);
  const sourceResources=dataset.sourceResources??[];
  const issues=dataset.etlAnomalies.filter(a=>review==='all'||(review==='pending'?a.status==='Revisão Manual':a.status==='Saneado'));
  const matches=rows.filter(r=>(linkStatus==='all'||r.status===linkStatus) &&
    (!query.trim()||[r.student.fullName,r.student.classCode,r.link.category].some(s=>fold(s).includes(fold(query)))));
  const metrics=[
    {label:'Planilhas de origem',value:m.files, detail:'Arquivos registrados no inventário da base.'},
    {label:'Estudantes no cadastro',value:m.students,detail:`${num(m.unassignedClasses)} sem turma atribuída.`},
    {label:'E-mails identificados',value:m.emailLinks,detail:'Uma contagem de e-mails, não de matrículas.'},
    {label:'Links na origem',value:m.originalDocumentLinks,detail:'Total do inventário de origem; não comprova acesso.'},
    {label:'Vínculos documentais associados',value:m.linked,detail:'Referências listáveis, já vinculadas a estudantes.'},
    {label:'Links de origem não listados',value:m.originalDocumentLinks===undefined?undefined:Math.max(0,m.originalDocumentLinks-m.linked),detail:'Diferença do inventário. Não confundir com falta de acesso.'},
    {label:'Campos associados',value:m.sourceCells,detail:'Células de dados preservadas junto às fichas.'},
    {label:'Campos separados para revisão',value:m.isolatedCells,detail:m.sourceHeaders===undefined?'Sem inventário disponível.':`Além de ${num(m.sourceHeaders)} campo(s) de cabeçalho preservado(s).`},
    {label:'Pendências da importação',value:m.pending,detail:`${num(m.reviewed)} marcada(s) como saneada(s) na base. Não é contagem de estudantes.`},
  ];
  const statusCounts={unreviewed:m.unreviewed,opens:m.opens,denied:m.denied};

  function choose(next:typeof view){setView(next);setLimit(PAGE);}
  return <section aria-label="Conferência das planilhas" className="space-y-4">
    <header className="no-print rounded-xl border border-[#d9d5c8] bg-[#fffcf5] px-4 py-5 sm:px-6">
      <p className="notebook-kicker"><FileSpreadsheet size={16} aria-hidden="true"/> Dados de origem</p>
      <h2 className="font-serif text-3xl text-[#193c35] mt-1">Conferência das planilhas</h2>
      <p className="text-sm text-slate-700 mt-2">{local?'Base no cofre local. Conferir referências e permissões são etapas diferentes.':'Demonstração · dados fictícios. A conferência de acesso abaixo é apenas uma simulação.'}</p>
      <div className="flex flex-wrap gap-2 mt-4" aria-label="Etapas da conferência">
        {([['summary','Resumo da importação'],['review','Revisar pendências'],['access','Acesso aos links']] as const).map(([id,label])=>
          <button key={id} type="button" className={view===id?'notebook-primary':'notebook-secondary'} aria-pressed={view===id} onClick={()=>choose(id)}>{label}</button>)}
      </div>
    </header>
    {view==='summary'&&<>
      <div className="flex flex-wrap justify-end no-print">
        <button type="button" className="notebook-secondary" onClick={()=>window.print()}><Printer size={15} aria-hidden="true"/> Imprimir resumo sem nomes</button>
      </div>
      <article className="reconciliation-print rounded-xl border border-slate-200 bg-white p-5 space-y-4" aria-label="Resumo sem dados individuais">
        <header className="flex items-center gap-3 border-b border-slate-200 pb-3">
          <img src="/brand/positivo-internacional.jpg" alt="" className="w-10 h-10 object-contain"/>
          <div><h3 className="font-semibold text-[#193c35]">Resumo de conferência da importação</h3>
          <p className="text-xs text-slate-600">{local?'Mentoria360 · Totais sem dados individuais':'Mentoria360 · Exemplo fictício'} · {formatSchoolDate(getTodayIso())}</p></div>
        </header>
        <dl className="reconciliation-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {metrics.map(row=><div key={row.label} className="rounded-lg border p-3 break-inside-avoid">
            <dt className="text-xs text-slate-700">{row.label}</dt>
            <dd className="text-base font-bold text-[#193c35]">{num(row.value)}</dd>
            <dd className="text-xs text-slate-600">{row.detail}</dd>
          </div>)}
        </dl>
        <div className="rounded-lg border p-3 text-sm break-inside-avoid">
          <h4 className="font-semibold">Conferência manual de acesso aos vínculos associados</h4>
          <ul className="mt-2 text-xs space-y-1">{Object.entries(statusCounts).map(([value,count])=>
            <li key={value}>{checkStatusLabels[value as DocCheckStatus]}: <strong>{num(count)}</strong></li>)}</ul>
          {m.notListable>0&&<p className="text-xs mt-2">{num(m.notListable)} referência(s) indisponível(is) para listar.</p>}
        </div>
        <p className="text-xs text-slate-600">A aplicação não abre nem consulta os documentos automaticamente. Um teste manual vale só para a conta usada naquela ocasião; não valida as permissões para outras pessoas.</p>
      </article>
    </>}
    {view==='review'&&<div className="no-print rounded-xl border bg-white p-5 space-y-3">
      <label className="grid gap-1 text-xs font-semibold max-w-xs">Situação da importação
        <select className={cx} value={review} onChange={e=>{setReview(e.target.value);setLimit(PAGE);}}>
          <option value="pending">A revisar</option><option value="resolved">Marcadas como saneadas</option><option value="all">Todas</option>
        </select>
      </label>
      <p role="status" className="text-xs text-slate-600">{issues.length} ocorrência(s) de importação. Corrija na origem; esta lista não atribui campos a estudantes.</p>
      <ol className="divide-y">
        {issues.slice(0,limit).map(issue=><li key={issue.id} className="py-2 text-sm break-words">
          <p><strong>{issue.sourceSheet} · {issue.cellRef}</strong> <span className="text-slate-600">· {issue.category}</span></p>
          <p className="text-xs text-slate-700">{labels[issue.rawValue]??'Confira esta célula na planilha de origem.'}</p>
        </li>)}
      </ol>
      {issues.length>limit&&<button className="notebook-secondary" onClick={()=>setLimit(limit+PAGE)}>Mostrar mais pendências</button>}
      {local&&sourceResources.length>0&&<details className="border rounded p-3">
        <summary className="cursor-pointer font-semibold text-sm">Campos isolados na origem ({sourceResources.length} linhas ou cabeçalhos)</summary>
        <p className="text-xs mt-2 text-slate-600">Confidencial. Estes campos não entram automaticamente na ficha do aluno.</p>
        <div className="mt-2 space-y-2">
          {sourceResources.map((row,i)=><details key={row.sheet+'-'+row.row+'-'+i} className="border rounded p-2">
            <summary className="cursor-pointer text-sm">{row.sheet} · {row.row===1?'cabeçalho':'linha '+row.row} ({row.fields.length} campos)</summary>
            {row.fields.map(f=><div key={f.cell} className="py-1 text-xs whitespace-pre-wrap break-words">
              <strong>{f.cell} · {f.label}:</strong> {f.value||'Sem valor textual'}
              {f.link&&<p>Vínculo guardado para revisão; não aberto.</p>}
              {f.comment&&<p>Comentário original: {f.comment.text}</p>}
            </div>)}
          </details>)}
        </div>
      </details>}
    </div>}
    {view==='access'&&<div className="no-print rounded-xl border bg-white p-5 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-semibold">Resultado de acesso
          <select className={cx} value={linkStatus} onChange={e=>{setLinkStatus(e.target.value as typeof linkStatus);setLimit(PAGE);}}>
            <option value="all">Todos os resultados</option>
            {Object.entries(checkStatusLabels).map(([key,value])=><option key={key} value={key}>{value} ({num(statusCounts[key as DocCheckStatus])})</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold">Buscar estudante, turma ou categoria
          <input className={cx} value={query} onChange={e=>{setQuery(e.target.value);setLimit(PAGE);}}/>
        </label>
      </div>
      <p className="text-xs text-slate-600">Abrir um link não muda o resultado. Registre apenas o que observou na conta usada no teste.
        {local?' Use Salvar alterações para gravar no cofre.':' Nenhum documento é aberto na demonstração.'}
      </p>
      <p className="text-xs font-semibold" role="status">{matches.length} vínculo(s) no filtro</p>
      <ul className="divide-y">
        {matches.slice(0,limit).map(({student,link,document,status,checkedAt})=><li key={link.id} className="py-3 flex flex-wrap justify-between items-start gap-3">
          <div className="min-w-0 break-words">
            <p className="font-semibold text-sm">{student.fullName} · {student.classCode==='SEM_TURMA'?'Sem turma':student.classCode}</p>
            <p className="text-xs text-slate-700">{link.category}{checkedAt?' · Conferência registrada em '+formatSchoolDate(checkedAt):''}</p>
            {local&&<a className="mt-1 inline-flex gap-1 items-center text-xs underline text-[#193c35]" href={document.href} target="_blank" rel="noopener noreferrer">
              Abrir referência no Google Docs <ExternalLink size={12} aria-hidden="true"/>
            </a>}
          </div>
          <label className="grid gap-1 text-xs font-semibold max-w-full">Resultado de {student.fullName}
            <select className={cx} value={status} onChange={e=>onCheck({linkId:link.id,status:e.target.value as DocCheckStatus})}>
              {Object.entries(checkStatusLabels).map(([key,value])=><option key={key} value={key}>{value}</option>)}
            </select>
          </label>
        </li>)}
      </ul>
      {matches.length>limit&&<button className="notebook-secondary" onClick={()=>setLimit(limit+PAGE)}>Mostrar mais vínculos</button>}
      {!matches.length&&<p className="text-sm text-slate-600">Nenhum vínculo corresponde aos filtros.</p>}
      {matches.some(r=>r.status!=='unreviewed')&&<p className="flex items-center gap-1 text-xs text-slate-600"><ClipboardCheck size={15} aria-hidden="true"/> Resultado manual registrado, não é uma auditoria de acesso do Google.</p>}
    </div>}
  </section>;
}
