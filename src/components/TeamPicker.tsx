import { UserRound } from 'lucide-react';
import type { TeamMember } from '../types/pedagogical';
import { classSummary } from '../lib/team';
import { initials } from '../lib/text';
import { Dialog } from './ui';

type Props = {
  open: boolean; team: TeamMember[]; me?: TeamMember; canManage: boolean;
  onChoose: (id: string) => void; onClose: () => void; onManage: () => void;
};

/** "Quem está usando?" — escolha única por computador, trocável a qualquer momento no topo. */
export function TeamPicker({ open, team, me, canManage, onChoose, onClose, onManage }: Props) {
  const people = team.filter(m => m.active).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  return <Dialog open={open} onClose={onClose} title="Quem está usando?"
    description="Escolha seu nome para ver primeiro o seu trabalho. A escolha fica salva neste computador e pode ser trocada no topo da tela.">
    {!people.length ? <div className="stack">
      <p className="muted-block">Ninguém da equipe foi cadastrado ainda.</p>
      {canManage && <button type="button" className="btn btn-primary" onClick={onManage}>Cadastrar a equipe</button>}
    </div> : <ul className="who-list" aria-label="Pessoas da equipe">
      {people.map(m => <li key={m.id}>
        <button type="button" className="who-option" aria-current={m.id === me?.id ? 'true' : undefined} onClick={() => onChoose(m.id)}>
          <span className="avatar" aria-hidden="true">{initials(m.name)}</span>
          <span className="who-text"><strong>{m.name}</strong><small>{m.focus} · {classSummary(m)}</small></span>
          {m.id === me?.id && <span className="chip chip-static">Você</span>}
        </button>
      </li>)}
    </ul>}
    <div className="form-actions">
      {me && <button type="button" className="btn btn-ghost" onClick={() => onChoose('')}><UserRound size={16} aria-hidden="true" /> Não me identificar</button>}
      {!me && people.length > 0 && <button type="button" className="btn btn-ghost" onClick={onClose}>Agora não</button>}
      {canManage && people.length > 0 && <button type="button" className="btn btn-secondary" onClick={onManage}>Editar a equipe</button>}
    </div>
  </Dialog>;
}
