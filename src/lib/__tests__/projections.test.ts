import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateAnnualCosts,
  calculateAnnualRevenue,
  calculateAnnualServiceRevenue,
  calculateCoveredPopulation,
  calculateEntitiesSummary,
  calculateOperationalCostForYear,
  calculateServiceBreakEven,
  calculateServiceProfitability,
  calculateSubscriptionRate,
  getCompoundFactor,
  getProjectionYears,
  getTariffPriceForEntity,
  hexToRgba,
  toSafeCssKey,
} from '../projections';
import { buildBackupPayload, validateBackupPayload } from '../backup';
import type { Entity, OperationalCost, Tariff } from '@/types';

const sampleTariffs: Tariff[] = [
  {
    id: 't1',
    service: 'GEOTER',
    category: 'Commune',
    populationMin: 0,
    populationMax: 5000,
    priceUser: 1000,
    discountFounder: 20,
  },
  {
    id: 't2',
    service: 'GEOTER',
    category: 'Autre',
    priceUser: 2000,
    priceFounder: 1500,
  },
  {
    id: 't3',
    service: 'SPANC',
    category: 'Commune',
    priceUser: 500,
  },
];

const sampleEntities: Entity[] = [
  {
    id: 'e1',
    nom: 'Commune A',
    entityType: 'Commune',
    population: 1200,
    type: 'Fondatrice',
    statut: 'Actif',
    services: [{ name: 'GEOTER', year: 2025 }],
  },
  {
    id: 'e2',
    nom: 'Commune B',
    entityType: 'Commune',
    population: 3000,
    type: 'Utilisatrice',
    statut: 'Inactif',
    services: [],
  },
  {
    id: 'e3',
    nom: 'Syndicat C',
    entityType: 'Syndicat',
    population: 10000,
    type: 'Fondatrice',
    statut: 'Actif',
    services: [{ name: 'GEOTER', year: 2026 }],
  },
];

const sampleCosts: OperationalCost[] = [
  {
    id: 'c1',
    service: 'GEOTER',
    costItem: 'Maintenance',
    category: 'Fixe',
    annualCost: 1000,
    notes: '',
  },
  {
    id: 'c2',
    service: 'Global',
    costItem: 'Logiciel mutualisé',
    category: 'Fixe',
    annualCost: 200,
    notes: '',
  },
  {
    id: 'c3',
    service: 'Global',
    costItem: 'Serveur amorti',
    category: 'Amortissement',
    annualCost: 500,
    notes: '',
    amortizationStartYear: 2026,
    amortizationDuration: 2,
  },
  {
    id: 'c4',
    service: 'Global',
    costItem: 'Investissement brut',
    category: 'À amortir',
    annualCost: 10000,
    notes: '',
  },
];

describe('Projection helpers', () => {
  it('converts hex colors to rgba and sanitizes CSS keys', () => {
    assert.equal(hexToRgba('#0077b6', 0.5), 'rgba(0, 119, 182, 0.5)');
    assert.equal(hexToRgba('hsl(var(--chart-1))', 0.5), 'hsl(var(--chart-1))');
    assert.equal(toSafeCssKey('Réseau Fibre Éducation'), 'reseau-fibre-education');
  });

  it('builds projection year ranges and compound factors', () => {
    assert.deepEqual(getProjectionYears(2025, 2027), [2025, 2026, 2027]);
    assert.deepEqual(getProjectionYears(2028, 2025), []);
    assert.equal(getCompoundFactor(10, 2025, 2025), 1);
    assert.ok(Math.abs(getCompoundFactor(10, 2027, 2025) - 1.21) < 1e-9);
  });

  it('applies founder discount and falls back to Autre tariff category', () => {
    assert.equal(getTariffPriceForEntity(sampleEntities[0], 'GEOTER', sampleTariffs), 800);
    assert.equal(getTariffPriceForEntity(sampleEntities[1], 'GEOTER', sampleTariffs), 1000);
    assert.equal(getTariffPriceForEntity(sampleEntities[2], 'GEOTER', sampleTariffs), 1500);
  });

  it('computes base and adoption revenues accurately with price increase', () => {
    const rev2025 = calculateAnnualServiceRevenue({
      year: 2025,
      startYear: 2025,
      service: 'GEOTER',
      entities: sampleEntities,
      tariffs: sampleTariffs,
      scenario: { adoptionRates: { GEOTER: 50 }, priceIncrease: 10, indexationRate: 0 },
    });
    assert.equal(rev2025.baseRevenue, 800);
    assert.equal(rev2025.adoptionRevenue, 500);
    assert.equal(rev2025.totalRevenue, 1300);
    assert.equal(rev2025.baseAdherentIds.size, 1);

    const rev2026 = calculateAnnualRevenue({
      year: 2026,
      startYear: 2025,
      services: ['GEOTER'],
      entities: sampleEntities,
      tariffs: sampleTariffs,
      scenario: { adoptionRates: { GEOTER: 50 }, priceIncrease: 10, indexationRate: 0 },
    });
    assert.ok(Math.abs(rev2026.baseRevenue - 2300 * 1.1) < 1e-9);
    assert.ok(Math.abs(rev2026.adoptionRevenue - 500 * 1.1) < 1e-9);
    assert.equal(rev2026.baseAdherentCount, 2);
  });

  it('excludes À amortir costs, indexes Fixe/Variable, and respects amortization windows without indexing', () => {
    assert.equal(
      calculateOperationalCostForYear({
        cost: sampleCosts[3],
        year: 2026,
        startYear: 2025,
        indexationRate: 5,
      }),
      0
    );
    assert.equal(
      calculateOperationalCostForYear({
        cost: sampleCosts[2],
        year: 2025,
        startYear: 2025,
        indexationRate: 5,
      }),
      0
    );
    assert.equal(
      calculateOperationalCostForYear({
        cost: sampleCosts[2],
        year: 2026,
        startYear: 2025,
        indexationRate: 5,
      }),
      500
    );
    assert.equal(
      calculateOperationalCostForYear({
        cost: sampleCosts[2],
        year: 2028,
        startYear: 2025,
        indexationRate: 5,
      }),
      0
    );

    const global2026 = calculateAnnualCosts({
      year: 2026,
      startYear: 2025,
      costs: sampleCosts,
      serviceFilter: 'Global',
      indexationRate: 10,
    });
    assert.ok(Math.abs(global2026 - (200 * 1.1 + 500)) < 1e-9);
  });

  it('allocates global costs accurately across services in profitability projections', () => {
    const rows = calculateServiceProfitability({
      years: [2025, 2026],
      startYear: 2025,
      services: ['GEOTER', 'SPANC'],
      entities: sampleEntities,
      tariffs: sampleTariffs,
      costs: sampleCosts,
      scenario: { adoptionRates: { GEOTER: 0, SPANC: 0 }, priceIncrease: 0, indexationRate: 10 },
    });

    const geoter2025 = rows.find((r) => r.year === 2025 && r.service === 'GEOTER');
    const geoter2026 = rows.find((r) => r.year === 2026 && r.service === 'GEOTER');
    assert.ok(geoter2025);
    assert.ok(geoter2026);
    assert.equal(geoter2025.coutsMutualises, 100);
    assert.ok(Math.abs(geoter2026.coutsMutualises - 360) < 1e-9);
    assert.ok(Math.abs(geoter2026.coutsSpecifiques - 1100) < 1e-9);
  });

  it('calculates subscription rate including projected adopters', () => {
    const rate = calculateSubscriptionRate({
      year: 2025,
      serviceFilter: 'GEOTER',
      services: ['GEOTER'],
      entities: sampleEntities,
      scenario: { adoptionRates: { GEOTER: 100 }, priceIncrease: 0, indexationRate: 0 },
    });
    assert.ok(Math.abs(rate - (2 / 3) * 100) < 1e-9);
  });

  it('computes covered population, break-even years, and per-capita metrics', () => {
    assert.equal(calculateCoveredPopulation(sampleEntities, 'GEOTER'), 11200);
    assert.equal(calculateCoveredPopulation(sampleEntities, 'SPANC'), 0);

    const results = calculateServiceBreakEven({
      years: [2025, 2026],
      startYear: 2025,
      services: ['GEOTER', 'SPANC'],
      entities: sampleEntities,
      tariffs: sampleTariffs,
      costs: sampleCosts,
      scenario: { adoptionRates: { GEOTER: 0, SPANC: 0 }, priceIncrease: 0, indexationRate: 10 },
    });
    const geoter = results.find((r) => r.service === 'GEOTER');
    const spanc = results.find((r) => r.service === 'SPANC');
    assert.ok(geoter && spanc);
    // 2025 GEOTER: 800 - 1100 = -300; 2026 GEOTER: 2300 - 1460 = +840 -> break-even 2026
    assert.equal(geoter.breakEvenYear, 2026);
    assert.ok(Math.abs(geoter.revenuePerCapita - 2300 / 11200) < 1e-9);
    assert.equal(spanc.breakEvenYear, null);
    assert.equal(spanc.revenuePerCapita, 0);
  });

  it('computes entities summary correctly', () => {
    const summary = calculateEntitiesSummary({
      entities: sampleEntities,
      tariffs: sampleTariffs,
      year: 2025,
    });
    assert.equal(summary.totalEntities, 3);
    assert.equal(summary.activeEntities, 2);
    assert.equal(summary.inactiveEntities, 1);
    assert.equal(summary.founderEntities, 2);
    assert.equal(summary.userEntities, 1);
    assert.equal(summary.totalPopulation, 14200);
    assert.equal(summary.coveredPopulation, 11200);
    assert.equal(summary.totalAnnualBaseRevenue, 800);
  });

  it('validates JSON backup payloads safely', () => {
    const valid = buildBackupPayload({
      services: [{ name: 'GEOTER', color: '#0077b6' }],
      entities: sampleEntities,
      tariffs: sampleTariffs,
      costs: sampleCosts,
      scenario: { adoptionRates: { GEOTER: 10 }, priceIncrease: 2, indexationRate: 1 },
      startYear: 2025,
      endYear: 2030,
      savedScenarios: [],
    });
    assert.equal(validateBackupPayload(valid).valid, true);
    assert.equal(validateBackupPayload({ foo: 'bar' }).valid, false);
    assert.equal(
      validateBackupPayload({ ...valid, data: { ...valid.data, startYear: 2030, endYear: 2025 } }).valid,
      false
    );
  });
});
