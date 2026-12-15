import type { ClassScope } from '../lib/classScope';
import { useState } from 'react';
import type { HealthCareAlert, StaffRole, Student, TimelineRecord } from '../types/pedagogical';
import { fetchInstitutionalCouncilExport, fetchInstitutionalDietaryExport } from '../lib/firebase';

type Report = {kind:'dietary';rows:HealthCareAlert[]} | {kind:'council';rows:TimelineRecord[]};
export function InstitutionalExport({role,students,scope='ALL'}:{role:StaffRole;students:Student[];scope?:ClassScope}) {
  const [report,setReport] = useState<Report|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const dietaryAllowed = role==='coordenacao'||role==='apoio_eventos';
  const councilAllowed = role==='coordenacao'||role==='mentor';

  async function request(kind: Report['kind']) {
    if (busy || (kind==='dietary' ? !dietaryAllowed : !councilAllowed)) return;
    if (!window.confirm('Confirme que a finalidade e os destinatários são autorizados. O arquivo exportado não estará protegido pelo app.')) return;
    setError(''); setReport(null); setBusy(true);
    try {
      if (kind === 'dietary') setReport({kind,rows:(await fetchInstitutionalDietaryExport()).filter(row=>scope==='ALL'||row.classCode===scope)});
      else setReport({kind,rows:(await fetchInstitutionalCouncilExport()).filter(row=>scope==='ALL'||row.classCode===scope)});
    } catch { setError('Não foi possível obter e registrar o relatório no servidor.'); }
    finally { setBusy(false); }
  }

  return <section className="rounded-lg border bg-white p-4 space-y-3" aria-label="Relatórios institucionais">
    <div className="no-print space-y-2">
      <h2 className="font-semibold">Relatórios institucionais</h2>
      <p className="text-xs text-slate-600">O servidor verifica o perfil e registra a ação antes de preparar o relatório. A turma selecionada limita a apresentação dos registros autorizados. Pautas de família ainda não estão liberadas nesta modalidade.</p>
      <div className="flex flex-wrap gap-3">
        {dietaryAllowed&&<button type="button" className="text-sm text-blue-800 underline" disabled={busy} onClick={()=>void request('dietary')}>Preparar orientações alimentares</button>}
        {councilAllowed&&<button type="button" className="text-sm text-blue-800 underline" disabled={busy} onClick={()=>void request('council')}>Preparar pauta de conselho</button>}
      </div>
      {busy&&<p role="status">Verificando acesso...</p>}
      {error&&<p role="alert">{error}</p>}
      {report&&<div className="flex gap-3"><button type="button" className="rounded bg-blue-800 px-2 py-1 text-white" onClick={()=>window.print()}>Imprimir ou salvar PDF</button><button type="button" onClick={()=>setReport(null)}>Fechar relatório</button></div>}
    </div>
    {report&&<div className="institutional-print print-only-container space-y-4">
      <header className="flex gap-3 items-center border-b pb-3">
        <img src="/brand/positivo-internacional.jpg" alt="" className="w-12 h-12 object-contain" />
        <div><strong>Colégio Positivo Internacional</strong><h3>{report.kind==='dietary'?'Orientações alimentares para eventos':'Pauta de conselho de classe'}</h3><p className="text-xs">Confidencial · Uso institucional</p></div>
      </header>
      {report.rows.length===0&&<p>Nenhum registro disponível para este perfil.</p>}
      {report.kind==='dietary' ? report.rows.map(row=><article key={row.id} className="border-b pb-2 break-inside-avoid"><strong>{row.studentName} · {row.classCode}</strong><p>{row.description}</p></article>)
        : report.rows.map(row=><article key={row.id} className="border-b pb-2 break-inside-avoid"><strong>{students.find(s=>s.id===row.studentId)?.fullName??'Estudante'} · {row.classCode}</strong><p>{row.occurredAt} · {row.summary}</p><p>{row.actionItems}</p></article>)}
    </div>}
  </section>;
}
