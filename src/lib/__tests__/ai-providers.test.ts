import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildOptimizationPrompt,
  normalizeBaseUrl,
  parseStructuredOptimization,
  runLocalOptimizationHeuristic,
} from '../ai-providers';

describe('AI providers helpers', () => {
  it('validates and normalizes provider base URLs', () => {
    assert.equal(normalizeBaseUrl(undefined, 'openrouter'), 'https://openrouter.ai/api/v1');
    assert.equal(
      normalizeBaseUrl('https://api.groq.com/openai/v1///', 'openai-compatible'),
      'https://api.groq.com/openai/v1'
    );
    assert.throws(() => normalizeBaseUrl('ftp://invalid.host', 'openai-compatible'));
  });

  it('builds structured prompts with live context and service names', () => {
    const { systemPrompt, userPrompt } = buildOptimizationPrompt({
      kpi: 'Résultat net',
      levers: 'Tarifs et adoption',
      constraints: 'Max +5%/an',
      historicalData: 'Revenus 2025: 16450 €',
      serviceNames: ['GEOTER', 'SPANC'],
      currentScenario: { adoptionRates: { GEOTER: 0, SPANC: 10 }, priceIncrease: 0, indexationRate: 1 },
    });
    assert.ok(systemPrompt.includes('JSON'));
    assert.ok(systemPrompt.includes('GEOTER, SPANC'));
    assert.ok(userPrompt.includes('Max +5%/an'));
    assert.ok(userPrompt.includes('Revenus 2025: 16450 €'));
  });

  it('parses fenced or plain JSON optimization responses and filters unknown services', () => {
    const raw = [
      'Voici ma recommandation :',
      '```json',
      JSON.stringify({
        priceIncrease: 4.6,
        indexationRate: 1.2,
        adoptionRates: { GEOTER: 30, SPANC: 25, UNKNOWN: 99 },
        summary: 'Hausse modérée et adoption renforcée.',
        rationale: 'Permet de réduire le déficit structurel.',
      }),
      '```',
    ].join('\n');

    const parsed = parseStructuredOptimization(raw, ['GEOTER', 'SPANC']);
    assert.equal(parsed.priceIncrease, 5);
    assert.equal(parsed.indexationRate, 1);
    assert.deepEqual(parsed.adoptionRates, { GEOTER: 30, SPANC: 25 });
    assert.equal(parsed.source, 'ai');
  });

  it('throws on invalid JSON responses', () => {
    assert.throws(() => parseStructuredOptimization('Aucune donnée JSON ici', ['GEOTER']));
    assert.throws(() => parseStructuredOptimization('{ invalide }', ['GEOTER']));
  });

  it('produces actionable offline heuristic recommendations', () => {
    const result = runLocalOptimizationHeuristic({
      kpi: 'Résultat net',
      serviceNames: ['GEOTER', 'SPANC'],
      currentScenario: { adoptionRates: { GEOTER: 0, SPANC: 5 }, priceIncrease: 0, indexationRate: 2 },
      netResultEndYear: -50000,
    });
    assert.equal(result.source, 'local');
    assert.ok(result.priceIncrease >= 3);
    assert.ok(result.adoptionRates.GEOTER >= 25);
    assert.ok(result.indexationRate <= 1);
  });
});
