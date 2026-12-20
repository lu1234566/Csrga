import React, { useId, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { StaffRole, Student, TeamMember, TimelineCategory, TimelineRecord } from '../types/pedagogical';
import { getAllowedTimelineCategoriesForRole, getDefaultVisibilityForCategory, TIMELINE_CATEGORY_LABELS, VISIBILITY_LABELS } from '../lib/pedagogicalLogic';
import { draftToRecord, emptyDraft, RECORD_TEMPLATES, validateDraft, visibilityChoices, type RecordDraft, type RecordErrors } from '../lib/recordForm';
import { classLabel, foldText } from '../lib/text';
import { describedBy, Field } from './ui';
import { OwnerField } from './OwnerField';

type Props = {
  role: StaffRole;
  author: { uid: string; name: string };
  today: string;
  students?: Student[];
  student?: Student;
  initialCategory?: TimelineCategory;
  onSubmit: (record: Omit<TimelineRecord, 'id'>) => void;
  onCancel?: () => void;
  saveNotice?: string;
  /** Equipe para escolher o responsável; sem equipe, o campo é texto livre. */
  team?: TeamMember[];
  me?: TeamMember;
  /** Responsável sugerido ao abrir (normalmente quem está usando). */
  defaultOwner?: string;
};

const VISIBILITY_HINTS = {
  geral: 'Toda a equipe docente vê.',
  mentoria: 'Somente mentoria e coordenação.',
  restrito_coordenacao: 'Somente a coordenação.',
} as const;

export function RecordForm({ role, author, today, students = [], student, initialCategory, onSubmit, onCancel, saveNotice, team = [], me, defaultOwner }: Props) {
  const ownerName = defaultOwner ?? author.name;
  const [resets, setResets] = useState(0);
  const uid = useId().replace(/:/g, '');
  const allowed = useMemo(() => getAllowedTimelineCategoriesForRole(role), [role]);
  const [draft, setDraft] = useState<RecordDraft>(() => emptyDraft(role, ownerName, today, initialCategory));
  const [errors, setErrors] = useState<RecordErrors>({});
  const [query, setQuery] = useState('');
  const [pickedId, setPickedId] = useState(student?.id ?? '');
  const matches = useMemo(() => {
    const q = foldText(query);
    const sorted = [...students].sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt-BR'));
    return q ? sorted.filter(s => foldText(`${s.fullName} ${s.raCode} ${s.classCode} ${classLabel(s.classCode)}`).includes(q)) : sorted;
  }, [students, query]);
  const target = student ?? matches.find(s => s.id === pickedId) ?? (query.trim() ? matches[0] : undefined);
  const [studentError, setStudentError] = useState('');

  const set = (patch: Partial<RecordDraft>) => {
    setDraft(prev => ({ ...prev, ...patch }));
    setErrors(prev => {
      const next = { ...prev };
      for (const key of Object.keys(patch)) delete next[key as keyof RecordErrors];
      return next;
    });
  };
  const id = (name: string) => `${uid}-${name}`;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const problems = validateDraft(draft, role, today);
    setErrors(problems);
    if (!target) setStudentError(query.trim() ? 'Nenhum estudante corresponde à busca. Ajuste o nome ou a turma.' : 'Escolha o estudante.');
    if (!target || Object.keys(problems).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-form="${uid}"] [aria-invalid="true"]`)?.focus());
      return;
    }
    onSubmit(draftToRecord(draft, target, author, role));
    setDraft(emptyDraft(role, ownerName, today, draft.category));
    setResets(n => n + 1);
    setErrors({});
  }

  if (!allowed.length) return <p className="field-hint">Seu perfil não registra atendimentos.</p>;

  return <form className="record-form" data-form={uid} onSubmit={submit} noValidate>
    {!student && <Field id={id('student')} label="Estudante" required error={studentError}
      hint={target ? <>Registrando para <strong>{target.fullName}</strong> · {classLabel(target.classCode)}</> : 'Busque pelo nome, RA ou turma.'}>
      <div className="student-picker">
        <span className="input-icon"><Search size={16} aria-hidden="true" />
          <input id={id('student')} data-autofocus type="search" autoComplete="off" placeholder="Buscar estudante"
            aria-invalid={Boolean(studentError) || undefined} aria-describedby={describedBy(id('student'), studentError, true)}
            value={query} onChange={e => { setQuery(e.target.value); setStudentError(''); setPickedId(''); }} />
        </span>
        <select aria-label="Escolher estudante da lista" value={target?.id ?? ''} onChange={e => { setPickedId(e.target.value); setStudentError(''); }}>
          {!target && <option value="">{matches.length ? 'Escolha na lista' : 'Nenhum estudante encontrado'}</option>}
          {matches.map(s => <option key={s.id} value={s.id}>{s.fullName} · {classLabel(s.classCode)}</option>)}
        </select>
      </div>
    </Field>}

    <div className="form-grid">
      <Field id={id('category')} label="Tipo de registro" error={errors.category}>
        <select id={id('category')} value={draft.category} aria-invalid={Boolean(errors.category) || undefined}
          onChange={e => { const category = e.target.value as TimelineCategory; set({ category, visibility: getDefaultVisibilityForCategory(category, role) }); }}>
          {allowed.map(category => <option key={category} value={category}>{TIMELINE_CATEGORY_LABELS[category]}</option>)}
        </select>
      </Field>
      <Field id={id('date')} label="Data do atendimento" required error={errors.occurredAt}>
        <input id={id('date')} type="date" max={today} value={draft.occurredAt} aria-invalid={Boolean(errors.occurredAt) || undefined}
          aria-describedby={describedBy(id('date'), errors.occurredAt)} onChange={e => set({ occurredAt: e.target.value })} />
      </Field>
    </div>

    <div className="template-row" aria-label="Modelos de texto">
      <span>Modelos:</span>
      {RECORD_TEMPLATES.filter(t => allowed.includes(t.category)).map(t => <button key={t.label} type="button" className="chip"
        onClick={() => set({ category: t.category, visibility: getDefaultVisibilityForCategory(t.category, role), summary: t.summary, nextStep: t.nextStep, dueDate: draft.dueDate || '' })}>{t.label}</button>)}
    </div>

    <Field id={id('summary')} label="O que foi conversado" required error={errors.summary}
      hint={`${draft.summary.trim().length}/2500 caracteres`}>
      <textarea id={id('summary')} rows={4} maxLength={2500} value={draft.summary} placeholder="Pontos principais da conversa, reunião ou conselho"
        aria-invalid={Boolean(errors.summary) || undefined} aria-describedby={describedBy(id('summary'), errors.summary, true)}
        onChange={e => set({ summary: e.target.value })} />
    </Field>

    <fieldset className="form-fieldset">
      <legend>Próximo passo <span>(opcional)</span></legend>
      <Field id={id('next')} label="O que ficou combinado" error={errors.nextStep}>
        <input id={id('next')} maxLength={1200} value={draft.nextStep} placeholder="Ex.: revisar o tema do projeto até sexta"
          aria-invalid={Boolean(errors.nextStep) || undefined} aria-describedby={describedBy(id('next'), errors.nextStep)}
          onChange={e => set({ nextStep: e.target.value })} />
      </Field>
      <div className="form-grid">
        <Field id={id('owner')} label="Responsável">
          <OwnerField key={resets} id={id('owner')} label="Responsável" value={draft.owner} disabled={!draft.nextStep.trim()} team={team} me={me}
            onChange={owner => set({ owner })} />
        </Field>
        <Field id={id('due')} label="Prazo" error={errors.dueDate}>
          <input id={id('due')} type="date" min={draft.occurredAt || undefined} value={draft.dueDate}
            aria-invalid={Boolean(errors.dueDate) || undefined} aria-describedby={describedBy(id('due'), errors.dueDate)}
            onChange={e => set({ dueDate: e.target.value })} />
        </Field>
      </div>
    </fieldset>

    <Field id={id('visibility')} label="Quem pode ver" hint={VISIBILITY_HINTS[draft.visibility]}>
      <select id={id('visibility')} value={draft.visibility} disabled={role === 'professor'} aria-describedby={id('visibility') + '-hint'}
        onChange={e => set({ visibility: e.target.value as RecordDraft['visibility'] })}>
        {visibilityChoices(role).map(level => <option key={level} value={level}>{VISIBILITY_LABELS[level]}</option>)}
      </select>
    </Field>

    {saveNotice && <p className="field-hint">{saveNotice}</p>}
    <div className="form-actions">
      {onCancel && <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancelar</button>}
      <button type="submit" className="btn btn-primary">Salvar registro</button>
    </div>
  </form>;
}
