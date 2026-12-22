import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateGlobalAllocationShares,
  calculateScenarioVariance,
  resolveAdoptionRateForYear,
} from '../projections';
import { runDataAudit } from '../data-audit';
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
    nom: 'Commune A',
    entityType: 'Commune',
    population: 3000,
    type: 'Utilisatrice',
    statut: 'Inactif',
    services: [],
  },
];

const tariffs: Tariff[] = [
  { id: 't1', service: 'GEOTER', category: 'Commune', priceUser: 1000 },
];

const costs: OperationalCost[] = [
  { id: 'c1', service: 'GEOTER', costItem: 'Fixe', category: 'Fixe', annualCost: 500, notes: '' },
  { id: 'c2', service: 'Global', costItem: 'Amort invalide', category: 'Amortissement', annualCost: 1000, notes: '' },
];

describe('Advanced features helpers', () => {
  it('resolves year-by-year adoption milestones with flat fallback', () => {
    const scenario = {
      adoptionRates: { GEOTER: 10 },
      adoptionMilestones: { GEOTER: { 2026: 25, 2029: 50 } },
      priceIncrease: 0,
      indexationRate: 0,
    };
    assert.equal(resolveAdoptionRateForYear(scenario, 'GEOTER', 2025), 10);
    assert.equal(resolveAdoptionRateForYear(scenario, 'GEOTER', 2026), 25);
    assert.equal(resolveAdoptionRateForYear(scenario, 'GEOTER', 2028), 25);
    assert.equal(resolveAdoptionRateForYear(scenario, 'GEOTER', 2030), 50);
  });

  it('computes Global cost allocation shares for equal, revenue, population, and custom modes', () => {
    const equal = calculateGlobalAllocationShares({ services: ['A', 'B'] });
    assert.equal(equal.A, 0.5);
    assert.equal(equal.B, 0.5);

    const byRev = calculateGlobalAllocationShares({
      services: ['A', 'B'],
      allocation: { mode: 'revenue' },
      revenuesByService: { A: 300, B: 100 },
    });
    assert.equal(byRev.A, 0.75);
    assert.equal(byRev.B, 0.25);

    const byPop = calculateGlobalAllocationShares({
      services: ['A', 'B'],
      allocation: { mode: 'population' },
      populationsByService: { A: 1000, B: 4000 },
    });
    assert.equal(byPop.A, 0.2);
    assert.equal(byPop.B, 0.8);

    const custom = calculateGlobalAllocationShares({
      services: ['A', 'B'],
      allocation: { mode: 'custom', customWeights: { A: 70, B: 30 } },
    });
    assert.equal(custom.A, 0.7);
    assert.equal(custom.B, 0.3);
  });

  it('decomposes scenario variance into adoption, price, and cost effects', () => {
    const variance = calculateScenarioVariance({
      year: 2026,
      startYear: 2025,
      services: ['GEOTER'],
      entities,
      tariffs,
      costs,
      baseScenario: { adoptionRates: { GEOTER: 0 }, priceIncrease: 0, indexationRate: 0 },
      targetScenario: { adoptionRates: { GEOTER: 50 }, priceIncrease: 10, indexationRate: 10 },
    });
    assert.equal(variance.adoptionEffect, 500);
    assert.ok(Math.abs(variance.priceEffect - 150) < 1e-9);
    assert.ok(Math.abs(variance.costEffect - -50) < 1e-9);
    assert.ok(Math.abs(variance.totalDelta - (variance.adoptionEffect + variance.priceEffect + variance.costEffect)) < 1e-9);
  });

  it('detects duplicate entities, missing service tariff/cost, and invalid amortizations', () => {
    const issues = runDataAudit({
      entities,
      tariffs,
      costs,
      services: [
        { name: 'GEOTER', color: '#0077b6' },
        { name: 'SPANC', color: '#40916c' },
      ],
    });
    assert.ok(issues.some((i) => i.id === 'duplicate-entities'));
    assert.ok(issues.some((i) => i.id === 'service-no-tariff-SPANC'));
    assert.ok(issues.some((i) => i.id === 'service-no-cost-SPANC'));
    assert.ok(issues.some((i) => i.id === 'invalid-amortization'));
  });
});
