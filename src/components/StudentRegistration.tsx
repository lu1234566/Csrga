import { useId, useRef, useState, type FormEvent } from 'react';
import { Download } from 'lucide-react';
import type { Student, ClassCode } from '../types/pedagogical';
import { blankStudent, CLASS_CODES, validateStudentRows, type StudentInput, type StudentRow } from '../lib/studentRegistration';
import { readStudentSpreadsheet } from '../lib/studentSpreadsheet';
import { getTodayIso } from '../lib/schoolDate';
import { classLabel } from '../lib/text';
import { Field, describedBy } from './ui';

type Mode = 'demo' | 'vault' | 'invite';
type Props = {
  students: Student[]; classFilter: ClassCode | 'ALL'; mode: Mode;
  onRegister: (rows: StudentRow[], source: 'manual' | 'batch') => string | null;
  onDone?: () => void;
};
type FieldKey = keyof StudentInput;

/** Maps a validation message to the field it belongs to, so it is shown next to that field. */
function fieldOf(message: string): FieldKey | 'other' {
  if (message.startsWith('Nome') || message.startsWith('Mesmo nome')) return 'name';
  if (message.startsWith('RA')) return 'ra';
  if (message.startsWith('E-mail')) return 'email';
  if (message.startsWith('Turma')) return 'classCode';
  if (message.startsWith('Ano letivo')) return 'year';
  if (message.startsWith('Etapa')) return 'stage';
  if (message.startsWith('Status')) return 'status';
  if (message.startsWith('Máximo')) return 'interests';
  return 'other';
}
const stageFor = (code: string) => code === '1MIN1' ? 'MYP' : code === 'SEM_TURMA' || !code ? '' : 'DP';
const modeNotice = (mode: Mode) => mode === 'invite'
  ? 'Nesta sessão por convite, cadastros não são sincronizados e se perdem ao encerrar.'
  : mode === 'vault' ? 'O cadastro entra na base aberta. Depois, use "Salvar alterações" para gravar no cofre.'
  : 'Demonstração: use apenas informações fictícias.';

export function StudentRegistration({ students, classFilter, mode, onRegister, onDone }: Props) {
  const uid = useId();
  const id = (key: string) => `${uid}-${key}`;
  const initial = (keep?: StudentInput) => keep
    ? { ...blankStudent(keep.year, keep.classCode), stage: keep.stage }
    : { ...blankStudent(getTodayIso().slice(0, 4), classFilter === 'ALL' ? '' : classFilter), stage: stageFor(classFilter === 'ALL' ? '' : classFilter) };
  const [tab, setTab] = useState<'manual' | 'batch'>('manual');
  const [draft, setDraft] = useState<StudentInput>(() => initial());
  const [errors, setErrors] = useState<Partial<Record<FieldKey | 'other', string>>>({});
  const [rows, setRows] = useState<StudentRow[]>([]);
  const [fileError, setFileError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const checked = validateStudentRows(rows, students, 'batch');
  const rowErrors = checked.filter(r => r.errors.length).length;

  const set = (key: FieldKey, value: string) => {
    setDraft(prev => key === 'classCode' ? { ...prev, classCode: value, stage: stageFor(value) || (value === 'SEM_TURMA' ? prev.stage : '') } : { ...prev, [key]: value });
    setErrors(prev => { const next = { ...prev }; delete next[key]; delete next.other; return next; });
    setNotice('');
  };
  const success = (count: number) => {
    setNotice(`${count} estudante(s) cadastrado(s). ${mode === 'vault' ? 'Salve as alterações no cofre.' : 'Disponíveis nesta sessão.'}`);
  };
  const submitManual = (event: FormEvent) => {
    event.preventDefault();
    const records = [{ line: 1, input: draft }];
    const problems = validateStudentRows(records, students, 'manual')[0].errors;
    if (problems.length) {
      const next: typeof errors = {};
      for (const message of problems) { const key = fieldOf(message); next[key] = next[key] ? next[key] + ' ' + message : message; }
      setErrors(next);
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const failure = onRegister(records, 'manual');
    if (failure) { setErrors({ other: failure }); return; }
    success(1);
    setDraft(initial(draft));
    setErrors({});
    requestAnimationFrame(() => document.getElementById(id('name'))?.focus());
  };
  const submitBatch = () => {
    setFileError('');
    const failure = onRegister(rows, 'batch');
    if (failure) { setFileError(failure); return; }
    success(rows.length);
    setRows([]);
  };
  const text = (key: FieldKey, label: string, opts: { required?: boolean; hint?: string; type?: string; autoComplete?: string; inputMode?: 'numeric' } = {}) =>
    <Field id={id(key)} label={<>{label}{!opts.required && <span className="field-optional"> (opcional)</span>}</>} required={opts.required} hint={opts.hint} error={errors[key]}>
      <input id={id(key)} type={opts.type ?? 'text'} inputMode={opts.inputMode} autoComplete={opts.autoComplete ?? 'off'} value={draft[key]}
        aria-invalid={Boolean(errors[key])} aria-describedby={describedBy(id(key), errors[key], Boolean(opts.hint))}
        onChange={e => set(key, e.target.value)} />
    </Field>;

  return <section className="stack" aria-label="Cadastro de estudantes">
    <div className="segmented" role="group" aria-label="Forma de cadastro">
      <button type="button" aria-pressed={tab === 'manual'} onClick={() => { setTab('manual'); setNotice(''); }}>Um estudante</button>
      <button type="button" aria-pressed={tab === 'batch'} onClick={() => { setTab('batch'); setNotice(''); }}>Importar planilha</button>
    </div>
    <p className="notice">{modeNotice(mode)}</p>
    {notice && <p role="status" className="notice notice-ok">{notice}{onDone && <> <button type="button" className="link-btn" onClick={onDone}>Concluir</button></>}</p>}

    {tab === 'manual' && <form ref={formRef} className="record-form" noValidate onSubmit={submitManual} aria-label="Novo estudante">
      <div className="form-grid">
        {text('name', 'Nome completo', { required: true, autoComplete: 'off' })}
        {text('ra', 'RA', { required: true, hint: '4 a 24 letras, números ou hífens.' })}
        {text('email', 'E-mail institucional', { type: 'email' })}
        {text('year', 'Ano letivo', { required: true, inputMode: 'numeric' })}
        <Field id={id('classCode')} label="Turma" required error={errors.classCode}>
          <select id={id('classCode')} value={draft.classCode} aria-invalid={Boolean(errors.classCode)} aria-describedby={describedBy(id('classCode'), errors.classCode)}
            onChange={e => set('classCode', e.target.value)}>
            <option value="">Selecione a turma</option>
            {CLASS_CODES.map(code => <option key={code} value={code}>{classLabel(code)}</option>)}
          </select>
        </Field>
        <Field id={id('stage')} label="Etapa" required={draft.classCode === 'SEM_TURMA'} error={errors.stage}
          hint={draft.classCode === 'SEM_TURMA' ? 'Escolha a etapa: sem turma não define MYP ou DP.' : 'Preenchida conforme a turma.'}>
          <select id={id('stage')} value={draft.stage} disabled={draft.classCode !== 'SEM_TURMA'} aria-invalid={Boolean(errors.stage)}
            aria-describedby={describedBy(id('stage'), errors.stage, true)} onChange={e => set('stage', e.target.value)}>
            <option value="">{draft.classCode ? 'Escolha a etapa' : 'Escolha a turma primeiro'}</option>
            <option value="MYP">MYP</option><option value="DP">DP</option>
          </select>
        </Field>
        <Field id={id('status')} label="Situação" error={errors.status}>
          <select id={id('status')} value={draft.status} onChange={e => set('status', e.target.value)}>
            <option value="ativo">Ativo</option><option value="transferido">Transferido</option>
          </select>
        </Field>
      </div>
      <details className="form-fieldset">
        <summary>Interesses, clubs e olimpíadas (opcional)</summary>
        <div className="form-grid">
          {text('interests', 'Áreas de interesse', { hint: 'Separe os itens com |' })}
          {text('clubs', 'Clubs', { hint: 'Separe os itens com |' })}
          {text('olympiads', 'Olimpíadas', { hint: 'Separe os itens com |' })}
        </div>
      </details>
      {errors.other && <p role="alert" className="field-error">{errors.other}</p>}
      <div className="form-actions">
        {onDone && <button type="button" className="btn btn-ghost" onClick={onDone}>Cancelar</button>}
        <button type="submit" className="btn btn-primary">Confirmar cadastro</button>
      </div>
    </form>}

    {tab === 'batch' && <div className="stack">
      <p className="item-text">Preencha a aba Estudantes do modelo. Aceitamos Excel (.xlsx) e CSV UTF-8, até 500 estudantes por arquivo. Se alguma linha tiver erro, nada é importado.</p>
      <a className="link-btn inline-flex" href="/templates/Mentoria360_Modelo_Importacao_Alunos.xlsx" download><Download size={16} aria-hidden="true" /> Baixar modelo Excel</a>
      <div className="field">
        <label htmlFor={id('file')}>Selecionar planilha</label>
        <input id={id('file')} type="file" accept=".xlsx,.csv" disabled={busy} onChange={async e => {
          const file = e.target.files?.[0]; if (!file) return;
          setBusy(true); setRows([]); setFileError(''); setNotice('');
          try { setRows(await readStudentSpreadsheet(file)); }
          catch (err) { setFileError(err instanceof Error ? err.message : 'Não foi possível ler o arquivo.'); }
          finally { setBusy(false); e.target.value = ''; }
        }} />
      </div>
      {busy && <p role="status">Lendo planilha…</p>}
      {fileError && <p role="alert" className="field-error">{fileError}</p>}
      {!!rows.length && <>
        <div className="chips"><strong>{rows.length} linhas</strong><span className="chip chip-static">{rows.length - rowErrors} válidas</span>
          <span className={'chip chip-static ' + (rowErrors ? 'chip-danger' : '')}>{rowErrors} com pendências</span></div>
        <ul className="item-list" aria-label="Prévia da importação">{checked.map(row => <li key={row.line}>
          <p className="item-title">Linha {row.line}: {row.student.fullName || 'Sem nome'}</p>
          <p className="item-meta">{row.student.raCode || 'Sem RA'} · {classLabel(row.student.classCode)} · {row.student.academicYear || 'Sem ano'}</p>
          {row.errors.length ? <ul className="field-error">{row.errors.map(problem => <li key={problem}>{problem}</li>)}</ul> : <p className="item-meta">Pronto para cadastrar</p>}
        </li>)}</ul>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setRows([])}>Descartar arquivo</button>
          <button type="button" className="btn btn-primary" disabled={rowErrors > 0} onClick={submitBatch}>Confirmar importação de {rows.length} estudantes</button>
        </div>
      </>}
    </div>}
  </section>;
}
