import { expect, test } from 'bun:test';
import { createPresentationDataset } from '../data/presentation';
import { makeFollowUpRows } from './followUps';
import { classSummary, memberFromDraft, myFollowUps, sameName, validateMember, validateTeam } from './team';
import { validatePrivateDataset } from './privateImport';
import { syntheticPrivateBase } from './syntheticPrivateFixture';

const now = new Date('2026-12-15T15:00:00Z');

test('valida nome, duplicidade sem acento e função da pessoa', () => {
  const team = [memberFromDraft({ name: 'Profa. Bia Prado', focus: 'Mentoria', classCodes: ['2MIN1'] }, 'a')];
  expect(validateMember({ name: 'ab', focus: 'Mentoria', classCodes: [] }, team)).toEqual({ name: 'Informe o nome com pelo menos 3 letras.' });
  expect(validateMember({ name: '  profa.  BIA prado ', focus: '', classCodes: [] }, team)).toEqual({
    name: 'Já existe alguém com este nome na equipe.', focus: 'Escolha a função na equipe.' });
  expect(validateMember({ name: 'Profa. Bia Prado', focus: 'Mentoria', classCodes: [] }, team, 'a')).toEqual({});
  expect(validateMember({ name: '=HIPERLINK()', focus: 'Mentoria', classCodes: [] }, team).name).toContain('não pode começar');
  expect(sameName('José  Lima', 'jose lima')).toBe(true);
});

test('normaliza turmas na ordem da escola e resume para a tela', () => {
  const m = memberFromDraft({ name: ' Ana  Souza ', focus: ' Mentoria ', classCodes: ['3MIN1', '1MIN1', 'SEM_TURMA'] }, 'x');
  expect(m).toEqual({ id: 'x', name: 'Ana Souza', focus: 'Mentoria', classCodes: ['1MIN1', '3MIN1', 'SEM_TURMA'], active: true });
  expect(classSummary(m)).toBe('1MIN1, 3MIN1, Sem turma');
  expect(classSummary({ ...m, classCodes: [] })).toBe('Todas as turmas');
});

test('meu trabalho: itens comigo e itens sem responsável das minhas turmas', () => {
  const base = createPresentationDataset(now);
  const rows = makeFollowUpRows(base, 'coordenacao', now);
  const alex = memberFromDraft({ name: 'prof. alex  vale', focus: 'Mentoria', classCodes: ['1MIN1'] }, 'alex');
  const bia = memberFromDraft({ name: 'Profa. Bia Prado', focus: 'Mentoria', classCodes: ['2MIN1'] }, 'bia');
  expect(myFollowUps(rows, alex).map(r => r.record.id).sort()).toEqual(['demo-lia-followup', 'demo-nina-followup']);
  expect(myFollowUps(rows, bia).map(r => r.record.id)).toEqual(['demo-theo-council']);
  expect(myFollowUps(rows, undefined)).toHaveLength(rows.length);
});

test('o cofre aceita a equipe válida e recusa pessoa com turma inexistente', () => {
  const base = syntheticPrivateBase();
  base.team = [{ id: 'p1', name: ' Pessoa  da Equipe ', focus: 'Mentoria', classCodes: ['SEM_TURMA'], active: true }];
  expect(validatePrivateDataset(base).team?.[0].name).toBe('Pessoa da Equipe');
  expect(() => validateTeam([{ id: 'p1', name: 'X', focus: 'M', classCodes: ['9ZZZ'], active: true }])).toThrow('Pessoa da equipe inválida.');
  expect(() => validateTeam([{ id: 'p1', name: 'X', focus: 'M', classCodes: [], active: true }, { id: 'p1', name: 'Y', focus: 'M', classCodes: [], active: true }])).toThrow();
});

test('base compartilhada: conta pessoal não é liberada pelo app, só mantida', () => {
  const base = { name: 'Pessoa Nova', focus: 'Mentoria', classCodes: [] };
  expect(validateMember({ ...base, email: 'nova@gmail.com' }, [], undefined, 'gmail.com').email).toContain('console do Firebase');
  expect(validateMember({ ...base, email: 'nova@escola.edu.br' }, [], undefined, 'escola.edu.br')).toEqual({});
  // Quem já está na equipe com conta pessoal pode ter o nome corrigido.
  const team = [memberFromDraft({ ...base, email: 'antiga@gmail.com' }, 'p1')];
  expect(validateMember({ ...base, name: 'Pessoa Antiga', email: 'antiga@gmail.com' }, team, 'p1', 'gmail.com')).toEqual({});
  // Fora da base compartilhada (sem domínio), o e-mail não libera acesso e não é barrado.
  expect(validateMember({ ...base, email: 'nova@gmail.com' }, [])).toEqual({});
});
