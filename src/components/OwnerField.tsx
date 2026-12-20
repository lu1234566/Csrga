import { useState } from 'react';
import type { TeamMember } from '../types/pedagogical';
import { sameName } from '../lib/team';

const OTHER = '@outra-pessoa';

type Props = {
  id: string; value: string; onChange: (name: string) => void;
  team: TeamMember[]; me?: TeamMember; disabled?: boolean; required?: boolean; className?: string;
  /** Rótulo usado no campo de nome livre ("Outra pessoa"). */
  label: string;
};

/**
 * Responsável escolhido da lista da equipe, para que "Só os meus" e "Meu trabalho" funcionem.
 * Sem equipe cadastrada, continua um campo de texto.
 */
export function OwnerField({ id, value, onChange, team, me, disabled, required, className, label }: Props) {
  const people = team.filter(m => m.active);
  const known = people.find(m => sameName(m.name, value));
  const [other, setOther] = useState(Boolean(value.trim() && !known));
  // Foco no campo livre só quando a pessoa acabou de escolher "Outra pessoa", nunca ao abrir uma edição.
  const [picked, setPicked] = useState(false);
  if (!people.length) return <input id={id} className={className} maxLength={100} required={required} disabled={disabled}
    value={value} onChange={e => onChange(e.target.value)} />;

  const selected = other ? OTHER : known?.name ?? '';
  return <span className="owner-field">
    <select id={id} className={className} value={selected} disabled={disabled} required={required && !other}
      onChange={e => { const next = e.target.value; setOther(next === OTHER); setPicked(next === OTHER); onChange(next === OTHER ? '' : next); }}>
      <option value="">{required ? 'Escolha quem vai fazer' : 'Sem responsável'}</option>
      {people.map(m => <option key={m.id} value={m.name}>{m.name}{m.id === me?.id ? ' (você)' : ''} · {m.focus}</option>)}
      <option value={OTHER}>Outra pessoa (fora da equipe)…</option>
    </select>
    {other && <input aria-label={label + ': nome de outra pessoa'} className={className} maxLength={100} required={required} disabled={disabled}
      placeholder="Nome de quem vai fazer" value={value} onChange={e => onChange(e.target.value)} autoFocus={picked} />}
  </span>;
}
