import { useId, useRef, useState, type FormEvent } from 'react';
import { PenLine, UserPlus } from 'lucide-react';
import type { ClassCode, TeamMember } from '../types/pedagogical';
import { CLASS_CODES } from '../lib/studentRegistration';
import { classSummary, memberFromDraft, TEAM_FOCUS_OPTIONS, validateMember, type MemberDraft, type MemberErrors } from '../lib/team';
import { classLabel } from '../lib/text';
import { describedBy, EmptyState, Field } from './ui';

const OTHER = '@outra';
const blank: MemberDraft = { name: '', focus: '', classCodes: [] };

type Props = {
  team: TeamMember[]; meId?: string; mode: 'demo' | 'presentation' | 'local' | 'invite' | 'institutional';
  /** Base compartilhada: e-mail da conta Google de quem está usando. */
  myEmail?: string;
  onSave: (team: TeamMember[], message: string) => void;
  onChooseMe: (id: string) => void;
};

export function TeamPanel({ team, meId, mode, myEmail, onSave, onChooseMe }: Props) {
  const shared = mode === 'institutional';
  const domain = shared && myEmail ? myEmail.split('@')[1] : undefined;
  const startDraft = (): MemberDraft => ({ ...blank, email: shared && myEmail && !team.some(m => m.email === myEmail) ? myEmail : '' });
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${uid}-${name}`;
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<MemberDraft>(startDraft);
  const [editing, setEditing] = useState<string>();
  const [otherFocus, setOtherFocus] = useState(false);
  const [errors, setErrors] = useState<MemberErrors>({});
  const [notice, setNotice] = useState('');
  const people = [...team].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'pt-BR'));
  const saveHint = shared ? ' Salvo na base compartilhada.' : mode === 'local' ? ' Salve as alterações no topo para guardar no cofre.' : mode === 'invite' ? ' Vale só nesta sessão.' : ' Demonstração: some ao recarregar.';

  const reset = () => { setDraft({ ...blank, email: '' }); setEditing(undefined); setOtherFocus(false); setErrors({}); };
  const startEdit = (m: TeamMember) => {
    setDraft({ name: m.name, focus: m.focus, classCodes: m.classCodes, email: m.email ?? '' }); setEditing(m.id); setErrors({}); setNotice('');
    setOtherFocus(!(TEAM_FOCUS_OPTIONS as readonly string[]).includes(m.focus));
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('input, select')?.focus());
  };
  const toggleClass = (code: ClassCode) => setDraft(d => ({ ...d, classCodes: d.classCodes.includes(code) ? d.classCodes.filter(c => c !== code) : [...d.classCodes, code] }));

  function submit(event: FormEvent) {
    event.preventDefault();
    const problems = validateMember(draft, team, editing, domain);
    setErrors(problems);
    if (Object.keys(problems).length) {
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const current = team.find(m => m.id === editing);
    const member = memberFromDraft(draft, editing ?? crypto.randomUUID().replace(/-/g, ''), current?.active ?? true);
    const next = editing ? team.map(m => m.id === editing ? member : m) : [...team, member];
    const message = (editing ? `Dados de ${member.name} atualizados.` : `${member.name} entrou na equipe.`) + saveHint;
    onSave(next, message); setNotice(message); reset();
  }
  const toggleActive = (m: TeamMember) => {
    if (shared && m.active && m.email && m.email === myEmail) { setNotice('Você não pode desativar a sua própria conta. Peça a outra pessoa da coordenação.'); return; }
    const message = (m.active ? `${m.name} foi desativado(a): sai das listas, mas os registros continuam.` : `${m.name} voltou para a equipe.`) + saveHint;
    onSave(team.map(x => x.id === m.id ? { ...x, active: !x.active } : x), message); setNotice(message);
    if (editing === m.id) reset();
  };

  return <section className="card" aria-labelledby="team-title">
    <div className="card-head"><div><h2 id="team-title">Equipe que usa o Mentoria360</h2>
      <p>O nome aparece como autor dos registros e na lista de responsáveis. As turmas definem o “Meu trabalho” de cada pessoa no Início.{shared ? ' O e-mail Google libera a entrada da pessoa na base compartilhada; desativar a pessoa retira o acesso.' : ''}</p></div></div>
    {notice && <p role="status" className="notice notice-ok">{notice}</p>}

    {!people.length ? <EmptyState title="Ninguém cadastrado ainda">Comece por você: preencha o formulário abaixo.</EmptyState> :
      <ul className="item-list" aria-label="Pessoas da equipe">{people.map(m => <li key={m.id} className="team-row" data-inactive={!m.active || undefined}>
        <div className="min-w-0">
          <p className="item-text"><strong>{m.name}</strong>{m.id === meId && <span className="chip chip-static">Você</span>}{!m.active && <span className="chip chip-static">Desativado</span>}</p>
          <p className="item-meta">{m.focus} · {classSummary(m)}{m.email ? ' · ' + m.email : ''}</p>
          {shared && <p className="item-meta">{!m.email ? 'Sem e-mail: não entra na base compartilhada.' : m.active ? 'Entra com Google.' : 'Acesso retirado.'}</p>}
        </div>
        <div className="team-row-actions">
          {!meId && !shared && m.active && <button type="button" className="btn btn-secondary btn-sm" aria-label={'Sou eu: ' + m.name} onClick={() => onChooseMe(m.id)}>Sou eu</button>}
          <button type="button" className="btn btn-ghost btn-sm" aria-label={'Editar ' + m.name} onClick={() => startEdit(m)}><PenLine size={14} aria-hidden="true" /> Editar</button>
          <button type="button" className="btn btn-ghost btn-sm" aria-label={(m.active ? 'Desativar ' : 'Reativar ') + m.name} onClick={() => toggleActive(m)}>{m.active ? 'Desativar' : 'Reativar'}</button>
        </div>
      </li>)}</ul>}

    <form ref={formRef} className="record-form inset-form" noValidate onSubmit={submit} aria-label={editing ? 'Editar pessoa da equipe' : 'Adicionar pessoa à equipe'}>
      <h3 className="section-title">{editing ? 'Editar pessoa' : 'Adicionar pessoa'}</h3>
      <div className="form-grid">
        <Field id={id('name')} label="Nome como aparece para a equipe" required error={errors.name} hint="Ex.: Profa. Ana Souza">
          <input id={id('name')} maxLength={100} autoComplete="off" value={draft.name} aria-invalid={Boolean(errors.name) || undefined}
            aria-describedby={describedBy(id('name'), errors.name, true)}
            onChange={e => { const name = e.target.value; setDraft(d => ({ ...d, name })); setErrors(({ name: _n, ...rest }) => rest); }} />
        </Field>
        <Field id={id('focus')} label="Função" required error={errors.focus}>
          <select id={id('focus')} value={otherFocus ? OTHER : draft.focus} aria-invalid={Boolean(errors.focus) || undefined}
            aria-describedby={describedBy(id('focus'), errors.focus)}
            onChange={e => { const v = e.target.value; setOtherFocus(v === OTHER); setDraft(d => ({ ...d, focus: v === OTHER ? '' : v })); setErrors(({ focus: _f, ...rest }) => rest); }}>
            <option value="">Escolha a função</option>
            {TEAM_FOCUS_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
            <option value={OTHER}>Outra função…</option>
          </select>
          {otherFocus && <input aria-label="Nome da função" maxLength={60} placeholder="Ex.: Orientação educacional" value={draft.focus}
            onChange={e => { const focus = e.target.value; setDraft(d => ({ ...d, focus })); }} />}
        </Field>
        {shared && <Field id={id('email')} label="E-mail Google da escola" error={errors.email}
          hint={domain ? `Libera a entrada com Google. Só e-mails @${domain}.` : 'Libera a entrada com Google.'}>
          <input id={id('email')} type="email" maxLength={120} autoComplete="off" value={draft.email ?? ''} aria-invalid={Boolean(errors.email) || undefined}
            aria-describedby={describedBy(id('email'), errors.email, true)}
            onChange={e => { const email = e.target.value; setDraft(d => ({ ...d, email })); setErrors(({ email: _e, ...rest }) => rest); }} />
        </Field>}
      </div>
      <fieldset className="form-fieldset">
        <legend>Turmas que acompanha <span>(deixe sem marcar para todas)</span></legend>
        <div className="check-row">{CLASS_CODES.map(code => <label key={code} className="check">
          <input type="checkbox" checked={draft.classCodes.includes(code)} onChange={() => toggleClass(code)} /> {classLabel(code)}
        </label>)}</div>
      </fieldset>
      <div className="form-actions">
        {editing && <button type="button" className="btn btn-ghost" onClick={reset}>Cancelar</button>}
        <button type="submit" className="btn btn-primary"><UserPlus size={16} aria-hidden="true" /> {editing ? 'Salvar pessoa' : 'Adicionar à equipe'}</button>
      </div>
    </form>
  </section>;
}
