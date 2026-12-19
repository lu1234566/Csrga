import type { HubDataset, TeamMember } from '../types/pedagogical';

// Equipe fictícia da demonstração. Os nomes são os mesmos dos registros fictícios da base de exemplo.
export const DEMO_TEAM: TeamMember[] = [
  { id: 'demo-coord', name: 'Coord. Patrícia Duarte', focus: 'Coordenação geral', classCodes: [], active: true },
  { id: 'demo-camila', name: 'Profa. Camila Nogueira', focus: 'Mentoria', classCodes: ['1MIN1'], active: true },
  { id: 'demo-marcelo', name: 'Prof. Marcelo Tavares', focus: 'Mentoria', classCodes: ['2MIN1'], active: true },
  { id: 'demo-renata', name: 'Profa. Renata Figueiredo', focus: 'Mentoria', classCodes: ['2MIN2'], active: true },
  { id: 'demo-henrique', name: 'Prof. Henrique Bastos', focus: 'College Counseling', classCodes: ['3MIN1'], active: true },
];

/** Dá responsáveis aos próximos passos fictícios (um em cada três fica sem responsável, para mostrar a fila). */
export function withDemoTeam(dataset: HubDataset): HubDataset {
  let open = 0;
  const timelineRecords = dataset.timelineRecords.map(record => {
    if (record.followUpStatus === 'resolvido' || record.followUpOwner || !(record.actionItems ?? '').trim()) return record;
    if (open++ % 3 === 2) return record;
    const owner = DEMO_TEAM.find(m => m.classCodes.includes(record.classCode))?.name;
    return owner ? { ...record, followUpOwner: owner } : record;
  });
  return { ...dataset, team: DEMO_TEAM, timelineRecords };
}
