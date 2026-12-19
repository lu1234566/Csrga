import { ClipboardCheck, Home, RotateCcw, UserRound, Users } from 'lucide-react';

export type PresentationStep = 'inicio' | 'ficha' | 'turma' | 'conselho';

type Props = { step: PresentationStep | null; onStep: (step: PresentationStep) => void; onReset: () => void };
const steps = [
  { id: 'inicio', label: 'Início', icon: Home, note: 'Comece pelo prazo vencido de Lia: a tela inicial mostra o que precisa de atenção hoje, com o próximo passo e o responsável.' },
  { id: 'ficha', label: 'Ficha do estudante', icon: UserRound, note: 'Na ficha de Lia, veja a linha do tempo e registre uma conversa. O último contato e o próximo passo se atualizam na hora.' },
  { id: 'turma', label: 'Turma', icon: Users, note: 'A grade mostra, para cada estudante, há quanto tempo foi a última conversa com mentor, família e college. Filtre por "Sem conversa recente".' },
  { id: 'conselho', label: 'Conselho', icon: ClipboardCheck, note: 'Theo foi sinalizado pelo conselho sem apoio. Convoque-o e registre uma decisão com responsável e prazo: ela entra na pauta e vira próximo passo.' },
] as const;

export function PresentationGuide({ step, onStep, onReset }: Props) {
  return <section className="presentation-guide no-print" aria-label="Roteiro da demonstração">
    <div className="presentation-guide-head">
      <div><strong>Modo apresentação</strong><span>Dados fictícios · alterações só nesta sessão</span></div>
      <button type="button" className="btn btn-secondary btn-sm" onClick={onReset}><RotateCcw size={15} aria-hidden="true" /> Reiniciar demonstração</button>
    </div>
    <nav aria-label="Etapas do roteiro" className="presentation-steps">
      {steps.map(({ id, label, icon: Icon }, index) =>
        <button key={id} type="button" aria-current={step === id ? 'step' : undefined} onClick={() => onStep(id)}>
          <Icon size={17} aria-hidden="true" /><span>{index + 1}. {label}</span>
        </button>)}
    </nav>
    <p aria-live="polite">{steps.find(item => item.id === step)?.note ?? 'Você pode explorar livremente ou voltar a qualquer etapa do roteiro.'}</p>
  </section>;
}
