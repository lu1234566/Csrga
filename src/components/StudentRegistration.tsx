import { useId, useRef, useState, type FormEvent } from 'react';
import { Download, Trash2 } from 'lucide-react';
import type { Student, ClassCode } from '../types/pedagogical';
import { blankStudent, CLASS_CODES, mergeStudentEdit, studentToInput, validateStudentRows, type StudentInput, type StudentRow } from '../lib/studentRegistration';
import { readStudentSpreadsheet } from '../lib/studentSpreadsheet';
import { getTodayIso } from '../lib/schoolDate';
import { classLabel } from '../lib/text';
import { Field, describedBy } from './ui';

export type RegistrationMode = 'demo' | 'vault' | 'invite' | 'shared';
export type RegistrationTab = 'manual' | 'batch';
/** Either the error to show, or the ids of the students just registered. */
export type RegisterResult = { error: string } | { ids: string[] };
type FieldKey = keyof StudentInput;
type FieldErrors = Partial<Record<FieldKey | 'other', string>>;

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
const errorsByField = (problems: string[]) => {
  const next: FieldErrors = {};
  for (const message of problems) { const key = fieldOf(message); next[key] = next[key] ? next[key] + ' ' + message : message; }
  return next;
};
const stageFor = (code: string) => code === '1MIN1' ? 'MYP' : code === 'SEM_TURMA' || !code ? '' : 'DP';
const nextDraft = (prev: StudentInput, key: FieldKey, value: string): StudentInput => key === 'classCode'
  ? { ...prev, classCode: value, stage: stageFor(value) || (value === 'SEM_TURMA' ? prev.stage : '') }
  : { ...prev, [key]: value };
const focusFirstInvalid = (form: HTMLFormElement | null) =>
  requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());

export const registrationNotice = (mode: RegistrationMode) => mode === 'invite'
  ? 'Nesta sessão por convite, cadastros e edições não são sincronizados e se perdem ao encerrar.'
  : mode === 'vault' ? 'As mudanças entram na base aberta. Depois, use "Salvar alterações" para gravar no cofre.'
  : mode === 'shared' ? 'As mudanças são salvas na base compartilhada e aparecem para toda a coordenação.'
  : 'Demonstração: use apenas informações fictícias.';

/** The registration fields, shared by "new student" and "edit student". */
function StudentFields({ draft, errors, onChange, id, statusHint, extrasOpen }: {
  draft: StudentInput; errors: FieldErrors; onChange: (key: FieldKey, value: string) => void; id: (key: string) => string;
  statusHint?: string; extrasOpen?: boolean;
}) {
  const text = (key: FieldKey, label: string, opts: { required?: boolean; hint?: string; type?: string; inputMode?: 'numeric' } = {}) =>
    <Field id={id(key)} label={<>{label}{!opts.required && <span className="field-optional"> (opcional)</span>}</>} required={opts.required} hint={opts.hint} error={errors[key]}>
      <input id={id(key)} type={opts.type ?? 'text'} inputMode={opts.inputMode} autoComplete="off" value={draft[key]}
        aria-invalid={Boolean(errors[key])} aria-describedby={describedBy(id(key), errors[key], Boolean(opts.hint))}
        onChange={e => onChange(key, e.target.value)} />
    </Field>;
  return <>
    <div className="form-grid">
      {text('name', 'Nome completo', { required: true })}
      {text('email', 'E-mail institucional', { type: 'email', hint: 'Ajuda a evitar cadastro em duplicidade.' })}
      <Field id={id('classCode')} label="Turma" required error={errors.classCode}>
        <select id={id('classCode')} value={draft.classCode} aria-invalid={Boolean(errors.classCode)} aria-describedby={describedBy(id('classCode'), errors.classCode)}
          onChange={e => onChange('classCode', e.target.value)}>
          <option value="">Selecione a turma</option>
          {CLASS_CODES.map(code => <option key={code} value={code}>{classLabel(code)}</option>)}
        </select>
      </Field>
      {text('year', 'Ano letivo', { required: true, inputMode: 'numeric' })}
      <Field id={id('stage')} label="Etapa" required={draft.classCode === 'SEM_TURMA'} error={errors.stage}
        hint={draft.classCode === 'SEM_TURMA' ? 'Escolha a etapa: sem turma não define MYP ou DP.' : 'Preenchida conforme a turma.'}>
        <select id={id('stage')} value={draft.stage} disabled={draft.classCode !== 'SEM_TURMA'} aria-invalid={Boolean(errors.stage)}
          aria-describedby={describedBy(id('stage'), errors.stage, true)} onChange={e => onChange('stage', e.target.value)}>
          <option value="">{draft.classCode ? 'Escolha a etapa' : 'Escolha a turma primeiro'}</option>
          <option value="MYP">MYP</option><option value="DP">DP</option>
        </select>
      </Field>
      <Field id={id('status')} label="Situação" error={errors.status} hint={statusHint}>
        <select id={id('status')} value={draft.status} aria-describedby={describedBy(id('status'), errors.status, Boolean(statusHint))}
          onChange={e => onChange('status', e.target.value)}>
          <option value="ativo">Ativo</option><option value="transferido">Transferido</option>
        </select>
      </Field>
      {text('ra', 'RA', { hint: 'Se a escola usar: 4 a 24 letras, números ou hífens.' })}
    </div>
    <details className="form-fieldset" open={extrasOpen || Boolean(errors.interests)}>
      <summary>Interesses, clubs e olimpíadas (opcional)</summary>
      <div className="form-grid">
        {text('interests', 'Áreas de interesse', { hint: 'Separe os itens com |' })}
        {text('clubs', 'Clubs', { hint: 'Separe os itens com |' })}
        {text('olympiads', 'Olimpíadas', { hint: 'Separe os itens com |' })}
      </div>
    </details>
  </>;
}

type RegistrationProps = {
  students: Student[]; classFilter: ClassCode | 'ALL'; mode: RegistrationMode; initialTab?: RegistrationTab;
  onRegister: (rows: StudentRow[], source: 'manual' | 'batch') => RegisterResult;
  onOpenStudent?: (id: string) => void;
  onDone?: () => void;
};

export function StudentRegistration({ students, classFilter, mode, initialTab = 'manual', onRegister, onOpenStudent, onDone }: RegistrationProps) {
  const uid = useId();
  const id = (key: string) => `${uid}-${key}`;
  const initial = (keep?: StudentInput) => keep
    ? { ...blankStudent(keep.year, keep.classCode), stage: keep.stage }
    : { ...blankStudent(getTodayIso().slice(0, 4), classFilter === 'ALL' ? '' : classFilter), stage: stageFor(classFilter === 'ALL' ? '' : classFilter) };
  const [tab, setTab] = useState<RegistrationTab>(initialTab);
  const [draft, setDraft] = useState<StudentInput>(() => initial());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [rows, setRows] = useState<StudentRow[]>([]);
  const [fileError, setFileError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ count: number; name?: string; id?: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const checked = validateStudentRows(rows, students, 'batch');
  const rowErrors = checked.filter(r => r.errors.length).length;

  const change = (key: FieldKey, value: string) => {
    setDraft(prev => nextDraft(prev, key, value));
    setErrors(prev => { const next = { ...prev }; delete next[key]; delete next.other; return next; });
    setDone(null);
  };
  const submitManual = (event: FormEvent) => {
    event.preventDefault();
    const records = [{ line: 1, input: draft }];
    const problems = validateStudentRows(records, students, 'manual')[0].errors;
    if (problems.length) { setErrors(errorsByField(problems)); focusFirstInvalid(formRef.current); return; }
    const result = onRegister(records, 'manual');
    if ('error' in result) { setErrors({ other: result.error }); return; }
    setDone({ count: 1, name: draft.name.trim().replace(/\s+/g, ' '), id: result.ids[0] });
    setDraft(initial(draft));
    setErrors({});
    requestAnimationFrame(() => document.getElementById(id('name'))?.focus());
  };
  const submitBatch = () => {
    setFileError('');
    const result = onRegister(rows, 'batch');
    if ('error' in result) { setFileError(result.error); return; }
    setDone({ count: result.ids.length });
    setRows([]);
  };
  const switchTab = (next: RegistrationTab) => { setTab(next); setDone(null); };

  return <section className="stack" aria-label="Cadastro de estudantes">
    <div className="segmented" role="group" aria-label="Forma de cadastro">
      <button type="button" aria-pressed={tab === 'manual'} onClick={() => switchTab('manual')}>Um estudante</button>
      <button type="button" aria-pressed={tab === 'batch'} onClick={() => switchTab('batch')}>Importar planilha</button>
    </div>
    <p className="notice">{registrationNotice(mode)}</p>
    {done && <p role="status" className="notice notice-ok">
      {done.name ? `${done.name} cadastrado(a).` : `${done.count} estudante(s) cadastrado(s).`} {mode === 'vault' ? 'Salve as alterações no cofre.' : mode === 'shared' ? 'Salvo na base compartilhada.' : 'Disponível nesta sessão.'}
      {done.id && onOpenStudent && <> <button type="button" className="link-btn" onClick={() => onOpenStudent(done.id!)}>Abrir ficha</button></>}
      {onDone && <> <button type="button" className="link-btn" onClick={onDone}>Concluir</button></>}
    </p>}

    {tab === 'manual' && <form ref={formRef} className="record-form" noValidate onSubmit={submitManual} aria-label="Novo estudante">
      <StudentFields draft={draft} errors={errors} onChange={change} id={id} />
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
          setBusy(true); setRows([]); setFileError(''); setDone(null);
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
          <p className="item-meta">{classLabel(row.student.classCode)} · {row.student.academicYear || 'Sem ano'}{row.student.raCode ? ' · RA ' + row.student.raCode : ''}{row.student.institutionalEmail ? ' · ' + row.student.institutionalEmail : ''}</p>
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

type EditProps = {
  student: Student; students: Student[]; mode: RegistrationMode;
  /** Present only when the student has no history and can be removed. */
  onDelete?: () => void;
  /** Gets what the form had when it opened, so only the fields the person changed are saved. */
  onSave: (input: StudentInput, opened: StudentInput) => string | null;
  onCancel: () => void;
};

export function StudentEditForm({ student, students, mode, onDelete, onSave, onCancel }: EditProps) {
  const uid = useId();
  const id = (key: string) => `${uid}-${key}`;
  const [draft, setDraft] = useState<StudentInput>(() => studentToInput(student));
  const [opened, setOpened] = useState<StudentInput>(() => studentToInput(student));
  const [updatedMeanwhile, setUpdatedMeanwhile] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  // Someone else saved this student while the form was open: show their values in the fields this person left alone.
  const latest = studentToInput(student);
  if (JSON.stringify(latest) !== JSON.stringify(opened)) {
    setDraft(mergeStudentEdit(student, opened, draft));
    setOpened(latest);
    setUpdatedMeanwhile(true);
  }
  const formRef = useRef<HTMLFormElement>(null);
  const change = (key: FieldKey, value: string) => {
    setDraft(prev => nextDraft(prev, key, value));
    setErrors(prev => { const next = { ...prev }; delete next[key]; delete next.other; return next; });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problems = validateStudentRows([{ line: 1, input: draft }], students.filter(s => s.id !== student.id), 'manual')[0].errors;
    if (problems.length) { setErrors(errorsByField(problems)); focusFirstInvalid(formRef.current); return; }
    const failure = onSave(draft, opened);
    if (failure) setErrors({ other: failure });
  };
  const moving = draft.classCode !== student.classCode && CLASS_CODES.includes(draft.classCode as ClassCode);

  return <form ref={formRef} className="record-form" noValidate onSubmit={submit} aria-label="Editar cadastro">
    <p className="notice">{registrationNotice(mode)}</p>
    {updatedMeanwhile && <p className="notice" role="status" data-testid="edit-updated-meanwhile">Outra pessoa da coordenação salvou este cadastro enquanto ele estava aberto. Os campos que você não mexeu já mostram a versão nova; ao salvar, só o que você mudou é gravado.</p>}
    <StudentFields draft={draft} errors={errors} onChange={change} id={id}
      statusHint="Transferidos saem das listas de acompanhamento; o histórico continua guardado."
      extrasOpen={Boolean(student.areasOfInterest.length || student.clubs.length || student.olympiads.length)} />
    {moving && <p className="notice" role="status">Ao mudar de turma, projetos, apoios e documentos acompanham o estudante. Os registros antigos mantêm a turma em que foram feitos.</p>}
    {errors.other && <p role="alert" className="field-error">{errors.other}</p>}
    {!onDelete && <p className="item-meta">Este cadastro já tem histórico e não pode ser excluído. Para tirá-lo das listas, mude a situação para Transferido.</p>}
    <div className="form-actions">
      {onDelete && <button type="button" className="btn btn-ghost btn-danger-text push-start" onClick={onDelete}><Trash2 size={16} aria-hidden="true" /> Excluir cadastro</button>}
      <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
      <button type="submit" className="btn btn-primary">Salvar alterações</button>
    </div>
  </form>;
}
