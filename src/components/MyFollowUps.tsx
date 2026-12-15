import { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, Search } from 'lucide-react';
import {
  ALL_DATES, ALL_OWNERS, NO_OWNER, countFollowUps, dueLabels, filterFollowUpRows,
  makeFollowUpRows, type DueBucket,
} from '../lib/followUps';
import { TIMELINE_CATEGORY_LABELS } from '../lib/pedagogicalLogic';
import { formatSchoolDate } from '../lib/schoolDate';
import type { HubDataset, StaffRole, Student } from '../types/pedagogical';

type Props={ dataset:HubDataset; role:StaffRole; onOpenStudent:(student:Student)=>void };
const buckets:DueBucket[]=['late','today','week','later','undated'];
const itemStatus:Record<DueBucket,string>={late:'Prazo vencido',today:'Para hoje',week:'Próximos 7 dias',later:'Agendado',undated:'Sem prazo'};
const PAGE=12;

export function MyFollowUps({dataset,role,onOpenStudent}:Props){
  const [chosenOwner,setOwner]=useState({id:ALL_OWNERS,name:''});
  const [query,setQuery]=useState('');
  const [bucket,setBucket]=useState<DueBucket|typeof ALL_DATES>(ALL_DATES);
  const [limit,setLimit]=useState(PAGE);
  const rows=useMemo(()=>makeFollowUpRows(dataset,role),[dataset,role]);
  const owners=[...new Map(rows.filter(r=>r.owner).map(r=>[r.ownerId,r.owner]))]
    .sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'));
  const selected=filterFollowUpRows(rows,chosenOwner.id,query);
  const counts=countFollowUps(selected);
  const visible=bucket===ALL_DATES?selected:selected.filter(r=>r.bucket===bucket);
  const unassigned=rows.filter(r=>r.ownerId===NO_OWNER).length;
  return <section className="follow-ups notebook" aria-labelledby="follow-title">
    <header className="follow-up-head">
      <div>
        <p className="notebook-kicker"><CalendarDays size={16} aria-hidden="true"/> Prazos e responsáveis</p>
        <h2 id="follow-title">Meu acompanhamento</h2>
        <p>Veja cada encaminhamento em aberto. Selecione o responsável registrado para montar sua fila.</p>
      </div>
    </header>
    <div className="follow-up-controls">
      <label className="follow-up-field">Responsável pelo encaminhamento
        <select value={chosenOwner.id} onChange={e=>{setOwner({id:e.target.value,name:e.target.selectedOptions[0]?.text??''});setLimit(PAGE);}}>
          <option value={ALL_OWNERS}>Todos os responsáveis</option>
          <option value={NO_OWNER}>Sem responsável ({unassigned})</option>
          {owners.map(([id,name])=><option key={id} value={id}>{name}</option>)}
          {chosenOwner.id.startsWith('owner:')&&!owners.some(([id])=>id===chosenOwner.id)&&
            <option value={chosenOwner.id}>{chosenOwner.name}</option>}
        </select>
      </label>
      <label className="follow-up-field">Buscar estudante ou turma
        <span className="notebook-search"><Search size={16} aria-hidden="true"/><input value={query} onChange={e=>{setQuery(e.target.value);setLimit(PAGE);}} placeholder="Nome ou turma"/></span>
      </label>
    </div>
    <div className="follow-up-buckets" aria-label="Filtrar por prazo">
      <button type="button" aria-pressed={bucket===ALL_DATES} onClick={()=>{setBucket(ALL_DATES);setLimit(PAGE);}}>
        Todos os prazos <span>{selected.length}</span>
      </button>
      {buckets.map(key=><button type="button" key={key} aria-pressed={bucket===key} data-urgent={key==='late'}
        onClick={()=>{setBucket(key);setLimit(PAGE);}}>
        {dueLabels[key]} <span>{counts[key]}</span>
      </button>)}
    </div>
    <p className="follow-up-count" role="status" aria-live="polite">{visible.length} {visible.length===1?'encaminhamento':'encaminhamentos'}</p>
    {!visible.length ? <p className="notebook-empty">Nenhum encaminhamento em aberto para estes filtros.</p> :
      <ul className="follow-up-list">
        {visible.slice(0,limit).map(r=><li key={r.record.id}>
          <div className="follow-up-copy">
            <p className="follow-up-meta">{r.student.classCode==='SEM_TURMA'?'Sem turma':r.student.classCode} · {TIMELINE_CATEGORY_LABELS[r.record.category]}</p>
            <strong>{r.student.fullName}</strong>
            <p>{r.record.actionItems?.trim()||'Próxima ação não registrada.'}</p>
            <small>{r.owner ? 'Responsável: '+r.owner : 'Sem responsável atribuído'}</small>
          </div>
          <div className="follow-up-item-actions">
            <span className={r.bucket==='late'?'notebook-urgent':''}>
              {itemStatus[r.bucket]}{r.due?' · '+formatSchoolDate(r.due):''}
            </span>
            <button type="button" className="notebook-secondary" aria-label={'Abrir Ficha 360° de '+r.student.fullName}
              onClick={()=>onOpenStudent(r.student)}>Abrir ficha <ArrowRight size={14} aria-hidden="true"/></button>
          </div>
        </li>)}
      </ul>}
    {visible.length>limit&&<button className="notebook-secondary notebook-more" type="button" onClick={()=>setLimit(x=>x+PAGE)}>Mostrar mais encaminhamentos</button>}
  </section>;
}
