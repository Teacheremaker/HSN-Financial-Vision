import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateScenarioGoal, evaluateScenarioGoals } from '../goals';
import type { Entity, OperationalCost, Tariff } from '@/types';

const entities: Entity[] = [
  {
    id: 'e1',
    nom: 'Commune A',
    entityType: 'Commune',
    population: 1000,
    type: 'Utilisatrice',
    statut: 'Actif',
    services: [{ name: 'GEOTER', year: 2025 }],
  },
  {
    id: 'e2',
    nom: 'Commune B',
    entityType: 'Commune',
    population: 1000,
    type: 'Utilisatrice',
    statut: 'Inactif',
    services: [],
  },
];

const tariffs: Tariff[] = [
  { id: 't1', service: 'GEOTER', category: 'Commune', priceUser: 1000 },
];

const costs: OperationalCost[] = [
  { id: 'c1', service: 'GEOTER', costItem: 'Fixe', category: 'Fixe', annualCost: 1200, notes: '' },
];

const baseCtx = {
  startYear: 2025,
  endYear: 2030,
  services: ['GEOTER'],
  entities,
  tariffs,
  costs,
  scenario: { adoptionRates: { GEOTER: 100 }, priceIncrease: 0, indexationRate: 0 },
};

describe('Scenario goals evaluation', () => {
  it('evaluates net_result and revenue goals accurately', () => {
    const netRes = evaluateScenarioGoal(
      { id: 'g1', label: 'Équilibre', type: 'net_result', targetValue: 0, year: 2026 },
      baseCtx
    );
    assert.equal(netRes.status, 'atteint');
    assert.equal(netRes.actualValue, 800);

    const revRes = evaluateScenarioGoal(
      { id: 'g2', label: 'Recettes', type: 'revenue', targetValue: 2500, year: 2026 },
      baseCtx
    );
    assert.equal(revRes.status, 'proche');
    assert.equal(revRes.progressPercent, 80);
  });

  it('evaluates adoption_rate, cost_per_capita, and break_even_year goals', () => {
    const adoptionRes = evaluateScenarioGoal(
      { id: 'g3', label: 'Adoption', type: 'adoption_rate', targetValue: 80, year: 2026 },
      baseCtx
    );
    assert.equal(adoptionRes.status, 'atteint');
    assert.equal(adoptionRes.actualValue, 100);

    const costCapitaRes = evaluateScenarioGoal(
      { id: 'g4', label: 'Coût/hab', type: 'cost_per_capita', targetValue: 1.5, year: 2026 },
      baseCtx
    );
    assert.equal(costCapitaRes.status, 'atteint');
    assert.equal(costCapitaRes.actualValue, 1.2);

    const breakEvenRes = evaluateScenarioGoal(
      { id: 'g5', label: 'Point mort', type: 'break_even_year', targetValue: 2025, year: 2030 },
      baseCtx
    );
    assert.equal(breakEvenRes.status, 'atteint');
    assert.equal(breakEvenRes.actualValue, 2025);
  });

  it('aggregates achieved counts across multiple goals', () => {
    const summary = evaluateScenarioGoals(
      [
        { id: '1', label: 'A', type: 'net_result', targetValue: 0, year: 2025 },
        { id: '2', label: 'B', type: 'revenue', targetValue: 99999, year: 2025 },
      ],
      baseCtx
    );
    assert.equal(summary.totalCount, 2);
    assert.equal(summary.achievedCount, 1);
  });
});
