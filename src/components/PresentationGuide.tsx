import { BookOpen, ChevronRight, ClipboardList, LayoutGrid, RotateCcw } from 'lucide-react';

export type PresentationStep = 'caderno' | 'ficha' | 'radar' | 'conselho';

type Props = { step: PresentationStep | null; onStep: (step: PresentationStep) => void; onReset: () => void };
const steps = [
  { id: 'caderno', label: 'Caderno', icon: BookOpen, note: 'Comece pelo prazo vencido de Lia. A fila mostra o próximo passo sem rotular a estudante.' },
  { id: 'ficha', label: 'Ficha 360°', icon: ClipboardList, note: 'Na ficha de Lia, abra a linha do tempo para ver o que já foi combinado com a mentoria.' },
  { id: 'radar', label: 'Radar', icon: LayoutGrid, note: 'Theo aparece no Radar porque o conselho recomendou apoio. Experimente escolher uma disciplina e convocá-lo.' },
  { id: 'conselho', label: 'Conselho', icon: ChevronRight, note: 'Registre uma decisão com responsável e prazo. Ela aparece na pauta da turma e vira um próximo passo no Caderno.' },
] as const;

export function PresentationGuide({ step, onStep, onReset }: Props) {
  return <section className="presentation-guide no-print" aria-label="Roteiro da demonstração">
    <div className="presentation-guide-head">
      <div><strong>Modo apresentação</strong><span>Dados fictícios · alterações só nesta sessão</span></div>
      <button type="button" className="notebook-secondary" onClick={onReset}><RotateCcw size={15} aria-hidden="true"/> Reiniciar demonstração</button>
    </div>
    <nav aria-label="Etapas do roteiro" className="presentation-steps">
      {steps.map(({id,label,icon: Icon}, index) =>
        <button key={id} type="button" aria-current={step===id ? 'step' : undefined} onClick={()=>onStep(id)}>
          <Icon size={17} aria-hidden="true"/><span>{index+1}. {label}</span>
        </button>
      )}
    </nav>
    <p aria-live="polite">{steps.find(item=>item.id===step)?.note ?? 'Você pode explorar livremente ou voltar a qualquer etapa do roteiro.'}</p>
  </section>;
}
