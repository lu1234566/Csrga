import { ArrowRight, BookOpen, FileText, Search, Users } from 'lucide-react';
import { useState } from 'react';
import type { ClassCode, HubDataset, Student } from '../types/pedagogical';

type Props = {
  dataset: HubDataset;
  onClass: (code: ClassCode | 'ALL') => void;
  onStudent: (student: Student) => void;
  onNotebook: () => void;
  onReports: () => void;
};

const fold = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
export function ClassHome({dataset,onClass,onStudent,onNotebook,onReports}: Props) {
  const [query,setQuery] = useState('');
  const q = fold(query.trim());
  const matches = q ? dataset.students.filter(s => fold(s.fullName + ' ' + s.raCode + ' ' + s.classCode).includes(q)).sort((a,b)=>a.fullName.localeCompare(b.fullName,'pt-BR')) : [];
  return <section className="class-home no-print" aria-label="Página inicial">
    <header className="class-home-heading">
      <div><h1>Qual turma vamos acompanhar?</h1><p>Escolha uma turma ou encontre um estudante para abrir sua ficha.</p></div>
      <img src="/brand/positivo-internacional.jpg" alt="" className="class-home-brand"/>
    </header>
    <div className="class-home-search">
      <label htmlFor="home-student-search">Encontrar estudante</label>
      <div><Search size={19} aria-hidden="true"/><input id="home-student-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome ou RA" /></div>
      {q && <ul aria-label="Resultados de estudantes">{matches.slice(0,8).map(s=><li key={s.id}><button type="button" onClick={()=>onStudent(s)}><span>{s.fullName}<small>{s.classCode==='SEM_TURMA'?'Sem turma':s.classCode}</small></span><ArrowRight size={17}/></button></li>)}{!matches.length&&<li className="p-3 text-sm">Nenhum estudante encontrado.</li>}{matches.length>8&&<li className="p-3 text-xs">Refine a busca para encontrar mais resultados.</li>}</ul>}
    </div>
    <div className="class-home-section"><h2>Turmas</h2><button type="button" onClick={()=>onClass('ALL')}>Ver todos os estudantes <ArrowRight size={16}/></button></div>
    <div className="class-home-grid">
      {dataset.classes.map(c=>{
        const count=dataset.students.filter(s=>s.classCode===c.code).length;
        return <button className="class-home-tile" type="button" key={c.code} onClick={()=>onClass(c.code)}>
          <span className="class-home-tile-icon"><Users size={21} aria-hidden="true"/></span>
          <strong>{c.code==='SEM_TURMA'?'Sem turma':c.code}</strong>
          <span>{count} {count===1?'estudante':'estudantes'}{c.code==='SEM_TURMA'?'': ' · '+c.programStage}</span>
          <ArrowRight className="class-home-arrow" size={20} aria-hidden="true"/>
        </button>;
      })}
    </div>
    <div className="class-home-section"><h2>Acesso rápido</h2></div>
    <div className="class-home-shortcuts">
      <button type="button" onClick={onNotebook}><BookOpen size={22}/><span><strong>Caderno de orientação</strong><small>Próximos passos e acompanhamento</small></span><ArrowRight size={17}/></button>
      <button type="button" onClick={onReports}><FileText size={22}/><span><strong>Relatórios</strong><small>PDF individual, turma e conselho</small></span><ArrowRight size={17}/></button>
    </div>
  </section>;
}
