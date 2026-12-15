import { ImportReconciliation } from './ImportReconciliation';
import type { WorkspaceEntry } from './WorkspaceV2';
import type { DocCheckInput } from '../lib/reconciliation';
import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import type { HubDataset, StaffRole } from '../types/pedagogical';
import {
  canViewAuditLogs,
  normalizeLegacyTerm,
  ROLE_LABELS,
} from '../lib/pedagogicalLogic';

interface GovernanceEtlViewProps {
  dataset: HubDataset;
  activeRole: StaffRole;
  onChangeRole: (role: StaffRole) => void;
  entries:WorkspaceEntry[];
  institutionalMode?:boolean;
  onCheck:(input:DocCheckInput)=>void;
}

const RBAC_MATRIX: {
  role: StaffRole;
  canSee: string;
  canEdit: string;
}[] = [
  {
    role: 'coordenacao',
    canSee: 'Acesso total, incluindo PEI clínico, saúde, família, ocorrências restritas e trilha de auditoria.',
    canEdit: 'Tudo + gestão de perfis, turmas, importação ETL e correção de estados concluídos.',
  },
  {
    role: 'mentor',
    canSee: 'Ficha 360° das turmas, projetos, reuniões de mentoria/college e alertas não restritos.',
    canEdit: 'Novos registros na linha do tempo, status de projetos, apoios e interesses.',
  },
  {
    role: 'professor',
    canSee: 'Turmas, interesses, clubes, olimpíadas, status acadêmico, restrições alimentares e sinalização de PEI (sem laudo).',
    canEdit: 'Registros de conselho de classe, indicação de apoio e observações gerais.',
  },
  {
    role: 'apoio_eventos',
    canSee: 'Apenas lista isolada de estudantes com restrições alimentares e alergias.',
    canEdit: 'Somente leitura (sem acesso a ocorrências, PEI ou dados clínicos).',
  },
];



export const GovernanceEtlView: React.FC<GovernanceEtlViewProps> = ({
  dataset,
  activeRole,
  onChangeRole, entries, onCheck, institutionalMode=false,
}) => {
  const [subTab, setSubTab] = useState<'rbac' | 'audit' | 'etl'>(institutionalMode?'rbac':'etl');
  const [rawTermInput, setRawTermInput] = useState('Commnications');

  const normalizedPreview = normalizeLegacyTerm(rawTermInput);
  const canSeeAudit = canViewAuditLogs(activeRole);

  return (
    <div className="space-y-6">
      {/* Segmented Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Seções de Governança e Migração"
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
        >
          {(
            [
              { id: 'rbac', label: 'Perfis & Privacidade (LGPD)' },
              { id: 'audit', label: `Trilha de Auditoria (${dataset.auditLogs.length})` },
              { id: 'etl', label: 'Conferência das planilhas' },
            ] as const
          ).filter(tab=>tab.id!=='etl'||!institutionalMode).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={subTab === tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: RBAC Matrix */}
      {subTab === 'rbac' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Matriz de Controle de Acesso por Perfil (RBAC &amp; LGPD)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              As permissões são aplicadas tanto na camada de interface quanto nas regras de
              segurança do banco de dados (coleções segregadas para PEI clínico e alertas
              alimentares).
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Perfil</th>
                  <th className="py-3 px-5">Escopo de Leitura</th>
                  <th className="py-3 px-5">Escopo de Edição</th>
                  <th className="py-3 px-5 text-right">Simular Visão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {RBAC_MATRIX.map((row) => {
                  const isCurrent = activeRole === row.role;
                  return (
                    <tr key={row.role} className={isCurrent ? 'bg-blue-50/40' : ''}>
                      <td className="py-4 px-5 font-semibold text-slate-900 whitespace-nowrap">
                        {ROLE_LABELS[row.role]}
                        {isCurrent && (
                          <span className="block text-xs font-medium text-blue-700 mt-0.5">
                            Perfil ativo agora
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-5 text-xs text-slate-700 leading-relaxed">
                        {row.canSee}
                      </td>
                      <td className="py-4 px-5 text-xs text-slate-700 leading-relaxed">
                        {row.canEdit}
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isCurrent}
                          onClick={() => onChangeRole(row.role)}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-default transition-colors"
                        >
                          {isCurrent ? 'Ativo' : 'Testar perfil'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: Audit Logs */}
      {subTab === 'audit' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Trilha de auditoria local
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Registra quem visualizou resumos clínicos de PEI, criou atendimentos, alterou status
              ou exportou relatórios pedagógicos.
            </p>
          </div>

          {!canSeeAudit ? (
            <div className="p-10 text-center space-y-2">
              <Lock className="w-6 h-6 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-900">
                Acesso restrito à Coordenação / Orientação
              </p>
              <p className="text-xs text-slate-500">
                Seu perfil atual ({ROLE_LABELS[activeRole]}) não possui permissão para consultar os
                registros de auditoria.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="py-3 px-4">Data / Hora</th>
                    <th className="py-3 px-4">Responsável</th>
                    <th className="py-3 px-4">Ação</th>
                    <th className="py-3 px-4">Alvo</th>
                    <th className="py-3 px-4">Detalhamento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100" data-testid="audit-log-tbody">
                  {dataset.auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        {log.timestamp}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {log.actorName} · {ROLE_LABELS[log.actorRole]}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-800 whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                        {log.targetType}/{log.targetId}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: ETL Migration 2026 & Downloadable SQL / Python */}
      {subTab === 'etl' && !institutionalMode && (
        <div className="space-y-6">
          <ImportReconciliation dataset={dataset} entries={entries} onCheck={onCheck}/>
          {/* Interactive Taxonomy Sanitizer Tester */}
          <section className="no-print bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-end gap-4">
            <div className="flex-1">
              <label htmlFor="taxonomy-tester" className="block text-xs font-semibold text-slate-900 mb-1">
                Testar normalizador de taxonomia (ex.: Fashion, Moda, Commnications, Achitecture)
              </label>
              <input
                id="taxonomy-tester"
                type="text"
                value={rawTermInput}
                onChange={(e) => setRawTermInput(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div className="flex-1 p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-2 text-sm">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="text-xs text-slate-500">Termo padronizado:</span>
              <span className="font-semibold text-slate-900">{normalizedPreview || '—'}</span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
