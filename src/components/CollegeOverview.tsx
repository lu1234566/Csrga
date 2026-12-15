import { useState } from 'react';
import { GraduationCap, Pencil, Plus } from 'lucide-react';
import type { Student, StaffRole } from '../types/pedagogical';
import type { WorkspaceEntry } from './WorkspaceV2';
import { canEditCollege, isValidSat, satGap, studentSat, updateStudentSat } from '../lib/collegeCounseling';

type Props = {
  students: Student[]; entries: WorkspaceEntry[]; year: number; role: StaffRole; query: string;
  studentFilter: string; onChange: React.Dispatch<React.SetStateAction<WorkspaceEntry[]>>;
  onEdit: (entry: WorkspaceEntry) => void; onAdd: (studentId: string) => void;
  onSaved: () => void;
};

export function CollegeOverview({students, entries, year, role, query, studentFilter, onChange, onEdit, onAdd, onSaved}: Props) {
  const [editing, setEditing] = useState<{studentId:string; score:string}|null>(null);
  const [error,setError] = useState('');
  if (!canEditCollege(role)) return null;
  const needle = query.trim().toLocaleLowerCase('pt-BR');
  const rows = students.filter(s => !studentFilter || s.id === studentFilter).map(student => ({
    student, score:studentSat(entries,student.id,year),
    applications:entries.filter(e=>e.moduleId==='college'&&e.studentId===student.id&&e.year===year)
  })).filter(({student,applications})=>!needle||[student.fullName,student.classCode,...applications.flatMap(a=>[a.values.university,a.values.country,a.values.course,a.title,a.status])].join(' ').toLocaleLowerCase('pt-BR').includes(needle));
  const totalApps = rows.reduce((n,row)=>n+row.applications.length,0);
  const withScore = rows.filter(row=>row.score).length;
  return <section aria-label="Overview College Counseling" className="space-y-4">
    <div className="grid grid-cols-3 gap-2">
      {[['Estudantes',rows.length],['Universidades pretendidas',totalApps],['SAT informado',withScore]].map(([label,value])=><div key={label} className="rounded-xl bg-slate-50 border border-slate-200 p-3"><p className="text-xs text-slate-600">{label}</p><strong className="text-xl text-slate-900">{value}</strong></div>)}
    </div>
    {!rows.length && <p className="text-sm text-slate-600 p-4 bg-slate-50 rounded-lg">Nenhum estudante corresponde aos filtros.</p>}
    {rows.map(({student,score,applications})=><article key={student.id} className="rounded-xl border border-slate-200 overflow-hidden">
      <div className="p-3 sm:p-4 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="font-semibold text-slate-900">{student.fullName}</h3><p className="text-xs text-slate-500">{student.classCode} · {applications.length} {applications.length===1?'universidade':'universidades'}</p></div>
        <div className="flex items-center gap-3">
          <div><p className="text-xs text-slate-500">SAT obtido</p><strong className="text-lg">{score||'—'}</strong></div>
          <button type="button" className="flex items-center gap-1 rounded-lg border bg-white px-3 py-2 text-xs font-medium text-blue-800" onClick={()=>{setEditing({studentId:student.id,score});setError('');}} aria-label={'Editar SAT de '+student.fullName}><Pencil size={14}/> Editar SAT</button>
        </div>
      </div>
      {editing?.studentId===student.id && <form className="p-3 border-b bg-blue-50 space-y-2" onSubmit={event=>{
        event.preventDefault();
        if(!isValidSat(editing.score)){setError('Informe uma pontuação de 400 a 1600, em múltiplos de 10, ou deixe em branco.');return;}
        onChange(prev=>updateStudentSat(prev,student.id,year,editing.score,role));setEditing(null);setError('');onSaved();
      }}>
        <label className="block text-sm font-medium">SAT obtido<input type="number" min={400} max={1600} step={10} value={editing.score} onChange={event=>setEditing({...editing,score:event.target.value})} className="block w-full max-w-xs rounded-lg border bg-white p-2 mt-1" /></label>
        <p className="text-xs text-slate-600">Pontuação total. Deixe em branco se ainda não houver resultado.</p>
        {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex gap-3"><button type="submit" className="rounded-lg bg-blue-700 text-white px-3 py-2 text-sm">Salvar SAT</button><button type="button" className="text-sm" onClick={()=>setEditing(null)}>Cancelar</button></div>
      </form>}
      <div className="p-3 sm:p-4 space-y-2">
        {applications.length===0 && <p className="text-sm text-slate-500 flex items-center gap-2"><GraduationCap size={18}/> Nenhuma universidade cadastrada.</p>}
        {applications.map(app=>{
          const target=app.values.satTarget||'';
          const gap=satGap(target,score);
          return <div key={app.id} className="grid sm:grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-lg border p-3">
            <div className="min-w-0"><p className="font-medium break-words">{app.values.university||app.title}</p><p className="text-xs text-slate-600 break-words">{[app.values.course,app.values.country,app.status].filter(Boolean).join(' · ')}</p></div>
            <div><p className="text-xs text-slate-500">SAT ideal</p><strong>{target||'—'}</strong>{gap!==null&&<p className={'text-xs '+(gap>0?'text-amber-800':'text-emerald-800')}>{gap>0?'Faltam '+gap+' pontos':'Meta atingida'}</p>}</div>
            <button type="button" className="text-sm text-blue-700 text-left sm:text-right py-2" onClick={()=>onEdit(app)}>Editar universidade</button>
          </div>;
        })}
        <button type="button" onClick={()=>onAdd(student.id)} className="flex items-center gap-1 text-sm font-medium text-blue-800 py-2"><Plus size={16}/> Adicionar universidade</button>
      </div>
    </article>)}
  </section>;
}
