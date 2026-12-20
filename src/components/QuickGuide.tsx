import { ArrowRight } from 'lucide-react';
import type { StaffRole } from '../types/pedagogical';
import { COMMON_TASKS, SCREEN_HELP, type HelpScreen } from '../lib/helpContent';
import { Dialog } from './ui';

type Props = {
  open: boolean; onClose: () => void; role: StaffRole; canManageTeam: boolean;
  onGo: (screen: HelpScreen | 'team') => void;
};

/** Uma página só: onde fica cada coisa e como fazer as tarefas mais comuns. */
export function QuickGuide({ open, onClose, role, canManageTeam, onGo }: Props) {
  const screens = (Object.keys(SCREEN_HELP) as HelpScreen[]).filter(s => s !== 'admin' || role === 'coordenacao');
  const tasks = COMMON_TASKS.filter(t => !t.go || screens.includes(t.go));
  return <Dialog open={open} onClose={onClose} size="lg" title="Guia rápido"
    description="Onde fica cada coisa e como fazer as tarefas mais comuns. Abra este guia sempre que precisar, pelo menu lateral.">
    <section aria-labelledby="guide-where" className="guide-section">
      <h3 id="guide-where" className="section-title">Onde fica cada coisa</h3>
      <ul className="guide-screens">
        {screens.map(key => <li key={key}>
          <button type="button" className="guide-screen" onClick={() => onGo(key)} aria-label={`Ir para ${SCREEN_HELP[key].label}`}>
            <strong>{SCREEN_HELP[key].label}</strong><span>{SCREEN_HELP[key].where}</span><ArrowRight size={16} aria-hidden="true" />
          </button>
        </li>)}
      </ul>
    </section>
    <section aria-labelledby="guide-tasks" className="guide-section">
      <h3 id="guide-tasks" className="section-title">Tarefas comuns</h3>
      <div className="guide-tasks">
        {tasks.map(task => <article key={task.title} className="guide-task">
          <h4>{task.title}</h4>
          <ol>{task.steps.map(step => <li key={step}>{step}</li>)}</ol>
        </article>)}
      </div>
    </section>
    {canManageTeam && <p className="notice">Primeira vez? Cadastre a equipe em Administração › Equipe.{' '}
      <button type="button" className="link-btn" onClick={() => onGo('team')}>Abrir a equipe</button></p>}
  </Dialog>;
}
