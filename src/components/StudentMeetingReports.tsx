import { useEffect, useRef, useState } from 'react';
import { Download, FolderDown } from 'lucide-react';
import type { ClassScope } from '../lib/classScope';
import type { HubDataset, StaffRole, Student } from '../types/pedagogical';
import {
  buildMeetingReport, canUseStaffReport, canUseSourceReport, reviewableReportRecords, selectBatchStudents,
  type ReportAudience, type ReportPeriod,
} from '../lib/meetingReport';
import { downloadReport, renderMeetingPdf, renderMeetingZip, safeReportFilePart } from '../lib/meetingReportFiles';
import { formatSchoolDate, getTodayIso } from '../lib/schoolDate';
import { TIMELINE_CATEGORY_LABELS } from '../lib/pedagogicalLogic';

interface Props {
  dataset:HubDataset; role:StaffRole; student:Student; scope?:ClassScope; mode?:'single'|'batch'|'both';
  onLogReportExport:(title:string,targetId:string)=>void;
}

const button = 'btn btn-primary';
const fold = (value:string)=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const classLabel = (code:string)=>code==='SEM_TURMA'?'Sem turma':code;
const audienceLabel = (audience:ReportAudience)=>audience==='source'?'integral':audience==='staff'?'interno':'familia';
const explain = (audience:ReportAudience) => audience==='source'
  ? 'Integral e confidencial: anexa todos os campos de origem vinculados ao estudante, inclusive os campos sensíveis das planilhas. Não é pauta de família. Itens em revisão não são atribuídos automaticamente.'
  : audience==='staff'
  ? 'Uso interno: histórico pedagógico e encaminhamentos visíveis. Ocorrências, PEI, alertas de saúde e notas restritas ficam fora.'
  : 'Para família: não inclui PEI, saúde, ocorrências, notas restritas ou registros de mentoria. Revise e escolha os registros gerais que podem sair.';

export function StudentMeetingReports({dataset,role,student,scope='ALL',mode='both',onLogReportExport}:Props){
  const [audience,setAudience] = useState<ReportAudience>(mode==='batch'?'staff':'family');
  const [period,setPeriod] = useState<ReportPeriod>({from:'',to:''});
  const [reviewed,setReviewed] = useState<string[]>([]);
  const [batchType,setBatchType] = useState<'class'|'selected'>('class');
  const [batchClass,setBatchClass] = useState(student.classCode);
  const [selected,setSelected] = useState<string[]>([]);
  const [search,setSearch] = useState('');
  const [status,setStatus] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const run = useRef<{active:boolean}|null>(null);
  const hostname=window.location.hostname;
  const sourceAllowed=canUseSourceReport(role,dataset,hostname);
  const safeAudience = !canUseStaffReport(role)||(audience==='source'&&!sourceAllowed)?'family':audience;
  const privateMode = dataset.sourceMode==='local';
  useEffect(()=> {
    return ()=>{ if(run.current) run.current.active=false; };
  }, [role,privateMode]);

  const badRange = Boolean(period.from&&period.to&&period.from>period.to);
  const periodForPreview = badRange?{ from:'', to:'' }:period;
  const build = (s:Student, approvedFamilyIds:string[] = []) =>
    buildMeetingReport({dataset,student:s,role,audience:safeAudience,period:periodForPreview,approvedFamilyIds,hostname});

  const report=build(student,reviewed);
  const records=reviewableReportRecords(dataset,student.id,role).sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt));
  const eligibleStudents=scope==='ALL'?dataset.students:dataset.students.filter(s=>s.classCode===scope);
  const classList=[...new Set(eligibleStudents.map(s=>s.classCode))].sort();
  const visibleBatch = selectBatchStudents(eligibleStudents,batchType==='class'?{scope:'class',classCode:batchClass}:{scope:'selected',studentIds:selected});
  const matching=eligibleStudents.filter(s=>fold(`${s.fullName} ${s.classCode} ${s.raCode}`).includes(fold(search.trim())));

  async function exportReport(batch:boolean) {
    if (busy || badRange || (batch&&(!canUseStaffReport(role)||!visibleBatch.length))) return;
    if (privateMode&&!window.confirm(batch
      ? `Exportar ${visibleBatch.length} arquivos fora do cofre? Confirme a finalidade e os destinatários autorizados. O ZIP e os PDFs não têm senha.`
      : 'Exportar este PDF fora do cofre? Confirme a finalidade e o destinatário autorizado. O arquivo não terá senha.')) return;
    if(safeAudience==='source'&&!window.confirm('O relatório integral pode conter dados sensíveis e referências a documentos. Exporte só se o aparelho, a finalidade e todas as pessoas destinatárias forem autorizados. Confirma?')) return;
    const job={active:true}; run.current=job;
    setBusy(true);setError('');setStatus(batch?'Preparando arquivos...':'Preparando PDF...');
    try {
      const today=getTodayIso();
      if (batch) {
        const bytes=await renderMeetingZip(visibleBatch.map(s=>({folder:s.classCode,report:build(s)})),done=>{
          if(job.active)setStatus(`Preparando arquivos: ${done} de ${visibleBatch.length}.`);
        });
        if(!job.active)return;
        downloadReport(bytes,`mentoria360-${audienceLabel(safeAudience)}-${today}.zip`,'application/zip');
        onLogReportExport(`Lote de relatórios (${audienceLabel(safeAudience)}): ${visibleBatch.length} PDFs`,
          batchType==='class'?batchClass:'selecao');
        setStatus(`${visibleBatch.length} PDFs preparados. Extraia o ZIP para abrir as pastas por turma.`);
      } else {
        const bytes=await renderMeetingPdf(report);
        if(!job.active)return;
        downloadReport(bytes,`mentoria360-${audienceLabel(safeAudience)}-${safeReportFilePart(student.fullName)}-${today}.pdf`,'application/pdf');
        onLogReportExport(`Relatório individual (${audienceLabel(safeAudience)}) preparado`,student.id);
        setStatus('PDF preparado para download.');
      }
    } catch {
      if(job.active){setError('Não foi possível preparar os arquivos. Nenhum relatório parcial foi baixado.');setStatus('');}
    } finally {
      if(job.active)setBusy(false);
      if(run.current===job)run.current=null;
    }
  }
  const batchBody = <>
    <fieldset disabled={busy} className="stack">
      <legend className="sr-only">Configurar lote</legend>
      <label className="toolbar-field">Quem entra no lote
        <select value={batchType} onChange={e=>{setBatchType(e.target.value as 'class'|'selected');setStatus('');setError('');}}>
          <option value="class">Estudantes ativos de uma turma</option>
          <option value="selected">Apenas os estudantes que eu marcar</option>
        </select>
      </label>
      {batchType==='class' ? <label className="toolbar-field">Turma para exportação
        <select value={batchClass} onChange={e=>setBatchClass(e.target.value as Student['classCode'])}>
          {classList.map(code=><option key={code} value={code}>{classLabel(code)}</option>)}
        </select>
      </label> : <div className="space-y-2">
        <label className="toolbar-field">Buscar estudante para o lote
          <input type="search" value={search} onChange={e=>setSearch(e.target.value)}/>
        </label>
        <div className="max-h-48 overflow-auto">
          {matching.map(s=><label key={s.id} className="min-w-0 flex items-start gap-2 py-1.5 text-xs">
            <input type="checkbox" checked={selected.includes(s.id)} onChange={e=>setSelected(e.target.checked?[...selected,s.id]:selected.filter(id=>id!==s.id))}/>
            <span>{s.fullName} · {classLabel(s.classCode)}{s.status==='transferido'?' · Transferido':''}</span>
          </label>)}
          {!matching.length&&<p className="text-xs">Nenhum estudante corresponde à busca.</p>}
        </div>
      </div>}
      <p className="field-hint">
        {visibleBatch.length} {visibleBatch.length===1?'estudante':'estudantes'} · um PDF por pessoa, em pastas por turma.
        {safeAudience==='family'?' O lote para família não inclui registros narrativos: revise-os individualmente antes de entregar.':''}
      </p>
      <button type="button" className={button} disabled={badRange||busy||!visibleBatch.length} onClick={()=>void exportReport(true)}>
        <FolderDown size={16} aria-hidden="true"/> Baixar pasta (ZIP)
      </button>
    </fieldset>
  </>;
  return <>
    <div className="report-settings stack no-print">
      <fieldset disabled={busy} className="stack">
        <legend className="section-title">Preparar a reunião</legend>
        <div className="toolbar">
          <label className="toolbar-field">Destino do relatório
            <select value={safeAudience} onChange={e=>{setAudience(e.target.value as ReportAudience);setStatus('');setError('');}}>
              <option value="family">Família · pauta revisada</option>
              {canUseStaffReport(role)&&<option value="staff">Coordenação · uso interno</option>}
              {sourceAllowed&&<option value="source">Coordenação · integral com as planilhas</option>}
            </select>
          </label>
          <label className="toolbar-field">Histórico a partir de
            <input aria-invalid={badRange} type="date" value={period.from} onChange={e=>setPeriod({...period,from:e.target.value})}/>
          </label>
          <label className="toolbar-field">Histórico até
            <input aria-invalid={badRange} type="date" value={period.to} onChange={e=>setPeriod({...period,to:e.target.value})}/>
          </label>
        </div>
        <p className="field-hint">{explain(safeAudience)} O período limita o histórico; encaminhamentos selecionados em aberto continuam visíveis.</p>
        {privateMode&&canUseStaffReport(role)&&!sourceAllowed&&<p className="field-hint">O anexo integral exige o aplicativo local (localhost) e uma base nova com a separação de pendências.</p>}
        {badRange&&<p role="alert" className="field-error">O início do período deve ser anterior ou igual ao fim.</p>}
        {mode!=='batch'&&safeAudience==='family'&&<details className="form-fieldset">
          <summary>Revisar registros para a família ({reviewed.length} selecionados)</summary>
          {!records.length&&<p className="pt-2">Nenhum registro geral elegível.</p>}
          <div className="mt-2 max-h-60 overflow-auto divide-y divide-slate-100">
            {records.map(r=><label key={r.id} className="flex gap-2 py-2 cursor-pointer">
              <input type="checkbox" className="mt-0.5 shrink-0 self-start" checked={reviewed.includes(r.id)}
                onChange={e=>setReviewed(e.target.checked?[...reviewed,r.id]:reviewed.filter(id=>id!==r.id))}/>
              <span className="min-w-0 break-words">
                <strong>{formatSchoolDate(r.occurredAt.slice(0,10))} · {TIMELINE_CATEGORY_LABELS[r.category]}</strong>
                <span className="block">{r.summary}</span>
                {r.actionItems&&<span className="block text-slate-600">Combinado: {r.actionItems}</span>}
              </span>
            </label>)}
          </div>
        </details>}
        {mode!=='batch'&&<button type="button" className={button} disabled={badRange||busy} onClick={()=>void exportReport(false)}>
          <Download size={16} aria-hidden="true"/> Baixar PDF individual
        </button>}
      </fieldset>

      {mode==='both'&&canUseStaffReport(role)&&<details className="form-fieldset">
        <summary>Exportar uma turma ou escolher estudantes</summary>
        {batchBody}
      </details>}
      {mode==='batch'&&canUseStaffReport(role)&&<section className="form-fieldset" aria-labelledby="batch-title">
        <h3 id="batch-title" className="section-title">Exportar uma turma ou escolher estudantes</h3>
        {batchBody}
      </section>}
      {privateMode&&<p className="notice">Os arquivos baixados ficam fora do cofre e sem senha. Guarde-os em local autorizado.</p>}
      {status&&<p role="status" className="notice notice-ok">{status}</p>}
      {error&&<p role="alert" className="field-error">{error}</p>}
    </div>
    {mode!=='batch'&&!badRange&&<article className="report-preview stack" aria-label="Prévia do relatório individual">
      <header className="border-b border-slate-200 pb-4">
        <img src="/brand/positivo-internacional.jpg" alt="Colégio Positivo Internacional" className="w-16 h-16 object-contain mb-3" />
        <p className="page-kicker">{report.mode}</p>
        <h3 className="text-2xl font-semibold mt-1">{report.name}</h3>
        <p className="text-sm text-slate-700">{report.title} · {report.subtitle}</p>
        <p className="text-xs text-slate-600 mt-2">Emissão: {report.issued} · Histórico: {report.period}</p>
      </header>
      {report.sections.map(section=><section key={section.title} className="space-y-2">
        <h4 className="section-title">{section.title}</h4>
        {section.rows.length ? <dl className="space-y-2">{section.rows.map((row,i)=>
          <div key={i} className="border-l-2 border-slate-200 pl-3 py-1 break-words">
            <dt className="text-xs font-semibold">{row.label}</dt>
            {row.detail&&<dd className="text-sm text-slate-700 whitespace-pre-line">{row.detail}</dd>}
          </div>)}</dl> : <p className="text-sm text-slate-600">{section.empty}</p>}
      </section>)}
      <section className="space-y-3"><h4 className="section-title">Assinaturas e ciência</h4><p className="text-sm">Data da reunião: ____ / ____ / ________</p><div className="grid sm:grid-cols-2 gap-8 pt-5">{(safeAudience==='family'?['Responsável pelo estudante','Representante da escola']:['Responsável pelo acompanhamento','Coordenação / orientação']).map(label=><div key={label} className="border-t border-slate-400 pt-2 text-xs">{label}</div>)}</div></section>
    </article>}
  </>;
}
