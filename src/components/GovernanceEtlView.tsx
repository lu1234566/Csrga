import React, { useState } from 'react';
import { Download, Lock, ShieldCheck } from 'lucide-react';
import type { HubDataset, StaffRole } from '../types/pedagogical';
import {
  canViewAuditLogs,
  normalizeLegacyTerm,
  ROLE_LABELS,
} from '../lib/pedagogicalLogic';
import { PYTHON_ETL_SCRIPT, SUPABASE_SQL_SCHEMA } from '../data/seed2026';

interface GovernanceEtlViewProps {
  dataset: HubDataset;
  activeRole: StaffRole;
  onChangeRole: (role: StaffRole) => void;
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

function triggerTextDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export const GovernanceEtlView: React.FC<GovernanceEtlViewProps> = ({
  dataset,
  activeRole,
  onChangeRole,
}) => {
  const [subTab, setSubTab] = useState<'rbac' | 'audit' | 'etl'>('rbac');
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
          className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
        >
          {(
            [
              { id: 'rbac', label: 'Perfis & Privacidade (LGPD)' },
              { id: 'audit', label: `Trilha de Auditoria (${dataset.auditLogs.length})` },
              { id: 'etl', label: 'Migração 2026 & Scripts ETL' },
            ] as const
          ).map((tab) => (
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
              Trilha Imutável de Auditoria (LGPD)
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
      {subTab === 'etl' && (
        <div className="space-y-6">
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Estudantes Migrados</p>
              <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                93
              </p>
              <p className="mt-1 text-xs text-slate-500">1MIN1: 26 · 2MIN: 44 · 3MIN1: 23</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Chaves RA via mailto:</p>
              <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                92 / 93
              </p>
              <p className="mt-1 text-xs text-slate-500">1 matrícula regularizada manualmente</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Google Docs Mapeados</p>
              <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                426
              </p>
              <p className="mt-1 text-xs text-slate-500">104 (1MIN1) · 205 (2MIN) · 117 (3MIN1)</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Inconsistências Auditadas</p>
              <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-emerald-700">
                {dataset.etlAnomalies.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">Relatório pré-migração validado</p>
            </div>
          </section>

          {/* Anomaly Conference Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Relatório de Conferência e Saneamento das 3 Planilhas 2026
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Correções automáticas de taxonomia bilíngue, digitação, cabeçalhos e hiperlinks.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => triggerTextDownload('supabase_schema_2026.sql', SUPABASE_SQL_SCHEMA)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar Schema SQL
                </button>
                <button
                  type="button"
                  onClick={() => triggerTextDownload('etl_saneamento_2026.py', PYTHON_ETL_SCRIPT)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar Script Python ETL
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="py-3 px-4">Planilha &amp; Célula</th>
                    <th className="py-3 px-4">Tipo</th>
                    <th className="py-3 px-4">Valor Original</th>
                    <th className="py-3 px-4">Normalização Aplicada</th>
                    <th className="py-3 px-4">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dataset.etlAnomalies.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                        {item.sourceSheet} · {item.cellRef}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{item.category}</td>
                      <td className="py-3 px-4 text-slate-700">{item.rawValue}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {item.normalizedValue}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            item.status === 'Saneado' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Interactive Taxonomy Sanitizer Tester */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-end gap-4">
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
