import type { Entity, OperationalCost, Tariff } from '@/types';

export type AdoptionRates = Record<string, number>;

export type AdoptionMilestones = Record<string, Record<number, number>>;

export type CostAllocationMode = 'equal' | 'revenue' | 'population' | 'custom';

export type CostAllocationConfig = {
  mode: CostAllocationMode;
  customWeights?: Record<string, number>;
};

export type ScenarioParams = {
  adoptionRates: AdoptionRates;
  adoptionMilestones?: AdoptionMilestones;
  priceIncrease: number;
  indexationRate: number;
};

export type AnnualServiceRevenue = {
  baseRevenue: number;
  adoptionRevenue: number;
  totalRevenue: number;
  baseAdherentIds: Set<string>;
  potentialAdherentCount: number;
  projectedAdherentCount: number;
};

export type AnnualRevenueSummary = {
  baseRevenue: number;
  adoptionRevenue: number;
  totalRevenue: number;
  baseAdherentCount: number;
  projectedAdherentCount: number;
};

export type ServiceProfitabilityPoint = {
  year: number;
  service: string;
  recettes: number;
  couts: number;
  resultat: number;
  recettesBase: number;
  recettesAdoption: number;
  coutsSpecifiques: number;
  coutsMutualises: number;
};

export const ALL_SERVICES_LABEL = 'Tous les services';

export function toSafeCssKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .toLowerCase();
}

export function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return hex;
  }
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getProjectionYears(startYear: number, endYear: number): number[] {
  if (startYear > endYear) return [];
  return Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);
}

export function getCompoundFactor(ratePercent: number, year: number, startYear: number): number {
  const elapsed = year > startYear ? year - startYear : 0;
  return Math.pow(1 + ratePercent / 100, elapsed);
}

/**
 * Resolves the effective adoption rate (%) for a service in a given year.
 * If adoptionMilestones are defined for that service, uses the latest milestone <= year,
 * otherwise falls back to the flat adoptionRates[service].
 */
export function resolveAdoptionRateForYear(
  scenario: ScenarioParams,
  service: string,
  year: number
): number {
  const serviceMilestones = scenario.adoptionMilestones?.[service];
  if (serviceMilestones) {
    const milestoneYears = Object.keys(serviceMilestones)
      .map(Number)
      .filter((y) => !Number.isNaN(y) && y <= year)
      .sort((a, b) => a - b);
    if (milestoneYears.length > 0) {
      const latestYear = milestoneYears[milestoneYears.length - 1];
      return serviceMilestones[latestYear] ?? 0;
    }
  }
  return scenario.adoptionRates[service] ?? 0;
}

function matchEntityType(category: string): string {
  const cat = category.toLowerCase();
  if (cat.includes("communauté d'agglo")) return "communauté d'agglo";
  if (cat.includes("communauté de communes")) return "communauté de communes";
  if (cat.includes("syndicat")) return "syndicat";
  if (cat.includes("département")) return "département";
  if (cat.includes("commune")) return "commune";
  return "autre";
}

export function getTariffPriceForEntity(entity: Entity, serviceName: string, allTariffs: Tariff[]): number {
  const serviceTariffs = allTariffs.filter((t) => t.service === serviceName);
  const entityTypeLower = entity.entityType?.toLowerCase() ?? 'commune';

  const populationMatches = (tariff: Tariff) => {
    if (tariff.populationMin === undefined && tariff.populationMax === undefined) {
      return true;
    }
    return (
      entity.population >= (tariff.populationMin ?? -Infinity) &&
      entity.population <= (tariff.populationMax ?? Infinity)
    );
  };

  const findLogic = (typeToMatch: string) =>
    serviceTariffs.find((t) => {
      const categoryType = matchEntityType(t.category);
      return categoryType === typeToMatch && populationMatches(t);
    });

  let matchedTariff = findLogic(entityTypeLower);
  if (!matchedTariff) {
    matchedTariff = findLogic('autre');
  }

  if (!matchedTariff) return 0;

  let price: number | undefined;
  if (entity.type === 'Fondatrice') {
    if (matchedTariff.discountFounder !== undefined && matchedTariff.priceUser !== undefined) {
      price = matchedTariff.priceUser * (1 - matchedTariff.discountFounder / 100);
    } else {
      price = matchedTariff.priceFounder;
    }
  } else {
    price = matchedTariff.priceUser;
  }

  return price ?? 0;
}

export function calculateAnnualServiceRevenue(params: {
  year: number;
  startYear: number;
  service: string;
  entities: Entity[];
  tariffs: Tariff[];
  scenario: ScenarioParams;
}): AnnualServiceRevenue {
  const { year, startYear, service, entities, tariffs, scenario } = params;
  const priceIncreaseFactor = getCompoundFactor(scenario.priceIncrease, year, startYear);

  let rawBaseRevenue = 0;
  let rawPotentialRevenue = 0;
  let potentialAdherentCount = 0;
  const baseAdherentIds = new Set<string>();

  for (const entity of entities) {
    const subscription = entity.services.find((s) => s.name === service);
    if (entity.statut === 'Actif') {
      if (subscription && year >= subscription.year) {
        rawBaseRevenue += getTariffPriceForEntity(entity, service, tariffs);
        baseAdherentIds.add(entity.id);
      }
    } else if (entity.statut === 'Inactif' && !subscription) {
      rawPotentialRevenue += getTariffPriceForEntity(entity, service, tariffs);
      potentialAdherentCount += 1;
    }
  }

  const adoptionRate = resolveAdoptionRateForYear(scenario, service, year) / 100;
  const baseRevenue = rawBaseRevenue * priceIncreaseFactor;
  const adoptionRevenue = rawPotentialRevenue * adoptionRate * priceIncreaseFactor;

  return {
    baseRevenue,
    adoptionRevenue,
    totalRevenue: baseRevenue + adoptionRevenue,
    baseAdherentIds,
    potentialAdherentCount,
    projectedAdherentCount: potentialAdherentCount * adoptionRate,
  };
}

export function calculateAnnualRevenue(params: {
  year: number;
  startYear: number;
  services: string[];
  entities: Entity[];
  tariffs: Tariff[];
  scenario: ScenarioParams;
}): AnnualRevenueSummary {
  const { year, startYear, services, entities, tariffs, scenario } = params;
  const baseAdherentIds = new Set<string>();
  let baseRevenue = 0;
  let adoptionRevenue = 0;
  let projectedAdherentCount = 0;

  for (const service of services) {
    const res = calculateAnnualServiceRevenue({
      year,
      startYear,
      service,
      entities,
      tariffs,
      scenario,
    });
    baseRevenue += res.baseRevenue;
    adoptionRevenue += res.adoptionRevenue;
    projectedAdherentCount += res.projectedAdherentCount;
    res.baseAdherentIds.forEach((id) => baseAdherentIds.add(id));
  }

  return {
    baseRevenue,
    adoptionRevenue,
    totalRevenue: baseRevenue + adoptionRevenue,
    baseAdherentCount: baseAdherentIds.size,
    projectedAdherentCount: Math.round(projectedAdherentCount),
  };
}

export function calculateOperationalCostForYear(params: {
  cost: OperationalCost;
  year: number;
  startYear: number;
  indexationRate: number;
}): number {
  const { cost, year, startYear, indexationRate } = params;

  if (cost.category === 'À amortir') {
    return 0;
  }

  if (cost.category === 'Amortissement') {
    const start = cost.amortizationStartYear ?? 0;
    const duration = cost.amortizationDuration ?? 0;
    if (duration <= 0 || year < start || year >= start + duration) {
      return 0;
    }
    return cost.annualCost || 0;
  }

  const indexationFactor = getCompoundFactor(indexationRate, year, startYear);
  return (cost.annualCost || 0) * indexationFactor;
}

export function calculateAnnualCosts(params: {
  year: number;
  startYear: number;
  costs: OperationalCost[];
  serviceFilter: string;
  indexationRate: number;
}): number {
  const { year, startYear, costs, serviceFilter, indexationRate } = params;

  return costs
    .filter((c) => c.category !== 'À amortir')
    .filter((c) => serviceFilter === ALL_SERVICES_LABEL || c.service === serviceFilter)
    .reduce(
      (sum, cost) =>
        sum + calculateOperationalCostForYear({ cost, year, startYear, indexationRate }),
      0
    );
}

export function calculateGlobalAllocationShares(params: {
  services: string[];
  allocation?: CostAllocationConfig;
  revenuesByService?: Record<string, number>;
  populationsByService?: Record<string, number>;
}): Record<string, number> {
  const { services, allocation, revenuesByService, populationsByService } = params;
  const shares: Record<string, number> = {};
  if (services.length === 0) return shares;

  const mode = allocation?.mode ?? 'equal';

  const normalizeWeights = (raw: Record<string, number>) => {
    const total = services.reduce((sum, s) => sum + Math.max(0, raw[s] ?? 0), 0);
    if (total <= 0) {
      services.forEach((s) => {
        shares[s] = 1 / services.length;
      });
      return shares;
    }
    services.forEach((s) => {
      shares[s] = Math.max(0, raw[s] ?? 0) / total;
    });
    return shares;
  };

  if (mode === 'revenue' && revenuesByService) {
    return normalizeWeights(revenuesByService);
  }
  if (mode === 'population' && populationsByService) {
    return normalizeWeights(populationsByService);
  }
  if (mode === 'custom' && allocation?.customWeights) {
    return normalizeWeights(allocation.customWeights);
  }

  services.forEach((s) => {
    shares[s] = 1 / services.length;
  });
  return shares;
}

export function calculateServiceProfitability(params: {
  years: number[];
  startYear: number;
  services: string[];
  entities: Entity[];
  tariffs: Tariff[];
  costs: OperationalCost[];
  scenario: ScenarioParams;
  allocation?: CostAllocationConfig;
}): ServiceProfitabilityPoint[] {
  const { years, startYear, services, entities, tariffs, costs, scenario, allocation } = params;

  const populationsByService: Record<string, number> = {};
  services.forEach((service) => {
    populationsByService[service] = calculateCoveredPopulation(entities, service);
  });

  return years.flatMap((year) => {
    const globalCostForYear = calculateAnnualCosts({
      year,
      startYear,
      costs,
      serviceFilter: 'Global',
      indexationRate: scenario.indexationRate,
    });

    const serviceRevenues = services.map((service) =>
      calculateAnnualServiceRevenue({
        year,
        startYear,
        service,
        entities,
        tariffs,
        scenario,
      })
    );

    const revenuesByService: Record<string, number> = {};
    services.forEach((service, idx) => {
      revenuesByService[service] = serviceRevenues[idx].totalRevenue;
    });

    const shares = calculateGlobalAllocationShares({
      services,
      allocation,
      revenuesByService,
      populationsByService,
    });

    return services.map((service, idx) => {
      const revenue = serviceRevenues[idx];
      const serviceSpecificCost = calculateAnnualCosts({
        year,
        startYear,
        costs,
        serviceFilter: service,
        indexationRate: scenario.indexationRate,
      });
      const allocatedGlobalCost = globalCostForYear * (shares[service] ?? 0);
      const totalCost = serviceSpecificCost + allocatedGlobalCost;

      return {
        year,
        service,
        recettes: revenue.totalRevenue,
        couts: totalCost,
        resultat: revenue.totalRevenue - totalCost,
        recettesBase: revenue.baseRevenue,
        recettesAdoption: revenue.adoptionRevenue,
        coutsSpecifiques: serviceSpecificCost,
        coutsMutualises: allocatedGlobalCost,
      };
    });
  });
}

export function calculateSubscriptionRate(params: {
  year: number;
  serviceFilter: string;
  services: string[];
  entities: Entity[];
  scenario: ScenarioParams;
}): number {
  const { year, serviceFilter, services, entities, scenario } = params;
  const totalEntities = entities.length;
  if (totalEntities === 0) return 0;

  const baseSubscribedEntityIds = new Set<string>();
  for (const entity of entities) {
    if (
      entity.services.some(
        (s) => s.year <= year && (serviceFilter === ALL_SERVICES_LABEL || s.name === serviceFilter)
      )
    ) {
      baseSubscribedEntityIds.add(entity.id);
    }
  }

  const potentialSubscribers = entities.filter((e) => e.statut === 'Inactif');
  const projectedSubscribedEntityIds = new Set<string>();
  const servicesForAdoption = serviceFilter === ALL_SERVICES_LABEL ? services : [serviceFilter];

  for (const service of servicesForAdoption) {
    const adoptionRate = resolveAdoptionRateForYear(scenario, service, year) / 100;
    const potentialForService = potentialSubscribers.filter(
      (e) => !e.services.some((s) => s.name === service)
    );
    const numToAdopt = Math.round(potentialForService.length * adoptionRate);

    for (let i = 0; i < numToAdopt; i++) {
      if (potentialForService[i]) {
        projectedSubscribedEntityIds.add(potentialForService[i].id);
      }
    }
  }

  const finalSubscribedIds = new Set([...baseSubscribedEntityIds, ...projectedSubscribedEntityIds]);
  return (finalSubscribedIds.size / totalEntities) * 100;
}

export type ServiceBreakEven = {
  service: string;
  breakEvenYear: number | null;
  cumulativeResult: number;
  finalYearResult: number;
  finalYearRevenue: number;
  finalYearCost: number;
  coveredPopulation: number;
  revenuePerCapita: number;
  costPerCapita: number;
};

export function calculateCoveredPopulation(entities: Entity[], serviceFilter?: string): number {
  return entities
    .filter((entity) => {
      if (entity.statut !== 'Actif') return false;
      if (!serviceFilter || serviceFilter === ALL_SERVICES_LABEL) return true;
      return entity.services.some((s) => s.name === serviceFilter);
    })
    .reduce((sum, entity) => sum + (entity.population || 0), 0);
}

export function calculateServiceBreakEven(params: {
  years: number[];
  startYear: number;
  services: string[];
  entities: Entity[];
  tariffs: Tariff[];
  costs: OperationalCost[];
  scenario: ScenarioParams;
  allocation?: CostAllocationConfig;
}): ServiceBreakEven[] {
  const { years, startYear, services, entities, tariffs, costs, scenario, allocation } = params;
  const rows = calculateServiceProfitability({
    years,
    startYear,
    services,
    entities,
    tariffs,
    costs,
    scenario,
    allocation,
  });

  const lastYear = years.length > 0 ? years[years.length - 1] : startYear;

  return services.map((service) => {
    const serviceRows = rows
      .filter((r) => r.service === service)
      .sort((a, b) => a.year - b.year);

    const breakEvenRow = serviceRows.find((r) => r.resultat >= 0);
    const lastRow = serviceRows.find((r) => r.year === lastYear);
    const cumulativeResult = serviceRows.reduce((sum, r) => sum + r.resultat, 0);
    const coveredPopulation = calculateCoveredPopulation(entities, service);

    const finalYearRevenue = lastRow?.recettes ?? 0;
    const finalYearCost = lastRow?.couts ?? 0;

    return {
      service,
      breakEvenYear: breakEvenRow ? breakEvenRow.year : null,
      cumulativeResult,
      finalYearResult: lastRow?.resultat ?? 0,
      finalYearRevenue,
      finalYearCost,
      coveredPopulation,
      revenuePerCapita: coveredPopulation > 0 ? finalYearRevenue / coveredPopulation : 0,
      costPerCapita: coveredPopulation > 0 ? finalYearCost / coveredPopulation : 0,
    };
  });
}

export type EntitiesSummary = {
  totalEntities: number;
  activeEntities: number;
  inactiveEntities: number;
  founderEntities: number;
  userEntities: number;
  totalPopulation: number;
  coveredPopulation: number;
  totalAnnualBaseRevenue: number;
  revenuePerCoveredCapita: number;
};

export function calculateEntitiesSummary(params: {
  entities: Entity[];
  tariffs: Tariff[];
  year: number;
}): EntitiesSummary {
  const { entities, tariffs, year } = params;

  let activeEntities = 0;
  let founderEntities = 0;
  let totalPopulation = 0;
  let coveredPopulation = 0;
  let totalAnnualBaseRevenue = 0;

  for (const entity of entities) {
    totalPopulation += entity.population || 0;
    if (entity.type === 'Fondatrice') {
      founderEntities += 1;
    }
    if (entity.statut === 'Actif') {
      activeEntities += 1;
      coveredPopulation += entity.population || 0;
      for (const sub of entity.services) {
        if (year >= sub.year) {
          totalAnnualBaseRevenue += getTariffPriceForEntity(entity, sub.name, tariffs);
        }
      }
    }
  }

  return {
    totalEntities: entities.length,
    activeEntities,
    inactiveEntities: entities.length - activeEntities,
    founderEntities,
    userEntities: entities.length - founderEntities,
    totalPopulation,
    coveredPopulation,
    totalAnnualBaseRevenue,
    revenuePerCoveredCapita:
      coveredPopulation > 0 ? totalAnnualBaseRevenue / coveredPopulation : 0,
  };
}

export type ScenarioVarianceBreakdown = {
  baseResult: number;
  targetResult: number;
  priceEffect: number;
  adoptionEffect: number;
  costEffect: number;
  totalDelta: number;
};

/**
 * Decomposes the net result difference between scenario A (baseline) and scenario B (target)
 * into: price effect, adoption effect, and cost effect.
 */
export function calculateScenarioVariance(params: {
  year: number;
  startYear: number;
  services: string[];
  entities: Entity[];
  tariffs: Tariff[];
  costs: OperationalCost[];
  baseScenario: ScenarioParams;
  targetScenario: ScenarioParams;
}): ScenarioVarianceBreakdown {
  const { year, startYear, services, entities, tariffs, costs, baseScenario, targetScenario } = params;

  const revBase = calculateAnnualRevenue({
    year,
    startYear,
    services,
    entities,
    tariffs,
    scenario: baseScenario,
  }).totalRevenue;

  const revAdoptionOnly = calculateAnnualRevenue({
    year,
    startYear,
    services,
    entities,
    tariffs,
    scenario: {
      ...baseScenario,
      adoptionRates: targetScenario.adoptionRates,
      adoptionMilestones: targetScenario.adoptionMilestones,
    },
  }).totalRevenue;

  const revTarget = calculateAnnualRevenue({
    year,
    startYear,
    services,
    entities,
    tariffs,
    scenario: targetScenario,
  }).totalRevenue;

  const costBase = calculateAnnualCosts({
    year,
    startYear,
    costs,
    serviceFilter: ALL_SERVICES_LABEL,
    indexationRate: baseScenario.indexationRate,
  });

  const costTarget = calculateAnnualCosts({
    year,
    startYear,
    costs,
    serviceFilter: ALL_SERVICES_LABEL,
    indexationRate: targetScenario.indexationRate,
  });

  const baseResult = revBase - costBase;
  const targetResult = revTarget - costTarget;

  return {
    baseResult,
    targetResult,
    adoptionEffect: revAdoptionOnly - revBase,
    priceEffect: revTarget - revAdoptionOnly,
    costEffect: -(costTarget - costBase),
    totalDelta: targetResult - baseResult,
  };
}
