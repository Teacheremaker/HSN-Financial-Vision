import type { Entity, OperationalCost, Tariff } from '@/types';
import type { ScenarioGoal, ScenarioGoalType } from '@/hooks/use-scenario-store';
import {
  ALL_SERVICES_LABEL,
  calculateAnnualCosts,
  calculateAnnualRevenue,
  calculateCoveredPopulation,
  calculateSubscriptionRate,
  getProjectionYears,
  type ScenarioParams,
} from '@/lib/projections';

export type GoalEvaluationStatus = 'atteint' | 'proche' | 'non_atteint';

export type GoalEvaluationResult = {
  goal: ScenarioGoal;
  actualValue: number | null;
  targetValue: number;
  progressPercent: number;
  status: GoalEvaluationStatus;
  formattedActual: string;
  formattedTarget: string;
  formattedDelta: string;
};

export const GOAL_TYPE_META: Record<
  ScenarioGoalType,
  { label: string; unit: 'eur' | 'percent' | 'year' | 'eur_hab'; direction: 'gte' | 'lte' }
> = {
  net_result: { label: 'Résultat net ≥', unit: 'eur', direction: 'gte' },
  revenue: { label: 'Recettes totales ≥', unit: 'eur', direction: 'gte' },
  adoption_rate: { label: "Taux d'adoption ≥", unit: 'percent', direction: 'gte' },
  cost_per_capita: { label: 'Coût / habitant ≤', unit: 'eur_hab', direction: 'lte' },
  break_even_year: { label: 'Point mort atteint ≤', unit: 'year', direction: 'lte' },
};

const formatEur = (v: number, decimals = 0) =>
  v.toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

function clampPct(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function evaluateScenarioGoal(
  goal: ScenarioGoal,
  ctx: {
    startYear: number;
    endYear: number;
    scenario: ScenarioParams;
    services: string[];
    entities: Entity[];
    tariffs: Tariff[];
    costs: OperationalCost[];
  }
): GoalEvaluationResult {
  const { startYear, endYear, scenario, services, entities, tariffs, costs } = ctx;
  const serviceFilter = goal.service && goal.service !== ALL_SERVICES_LABEL ? goal.service : ALL_SERVICES_LABEL;
  const scopedServices =
    serviceFilter === ALL_SERVICES_LABEL ? services : [serviceFilter];
  const targetYear = Math.min(Math.max(goal.year, startYear), endYear);

  if (goal.type === 'net_result') {
    const rev = calculateAnnualRevenue({
      year: targetYear,
      startYear,
      services: scopedServices,
      entities,
      tariffs,
      scenario,
    }).totalRevenue;
    const cost = calculateAnnualCosts({
      year: targetYear,
      startYear,
      costs,
      serviceFilter,
      indexationRate: scenario.indexationRate,
    });
    const actual = rev - cost;
    const delta = actual - goal.targetValue;
    const isAchieved = actual >= goal.targetValue;
    const progress =
      goal.targetValue === 0
        ? actual >= 0
          ? 100
          : cost > 0
          ? clampPct((rev / cost) * 100)
          : 0
        : isAchieved
        ? 100
        : clampPct((actual / goal.targetValue) * 100);
    const status: GoalEvaluationStatus = isAchieved
      ? 'atteint'
      : progress >= 80
      ? 'proche'
      : 'non_atteint';

    return {
      goal,
      actualValue: actual,
      targetValue: goal.targetValue,
      progressPercent: progress,
      status,
      formattedActual: formatEur(actual),
      formattedTarget: formatEur(goal.targetValue),
      formattedDelta: `${delta >= 0 ? '+' : ''}${formatEur(delta)}`,
    };
  }

  if (goal.type === 'revenue') {
    const actual = calculateAnnualRevenue({
      year: targetYear,
      startYear,
      services: scopedServices,
      entities,
      tariffs,
      scenario,
    }).totalRevenue;
    const delta = actual - goal.targetValue;
    const isAchieved = actual >= goal.targetValue;
    const progress =
      goal.targetValue <= 0 ? 100 : clampPct((actual / goal.targetValue) * 100);
    const status: GoalEvaluationStatus = isAchieved
      ? 'atteint'
      : progress >= 80
      ? 'proche'
      : 'non_atteint';

    return {
      goal,
      actualValue: actual,
      targetValue: goal.targetValue,
      progressPercent: progress,
      status,
      formattedActual: formatEur(actual),
      formattedTarget: formatEur(goal.targetValue),
      formattedDelta: `${delta >= 0 ? '+' : ''}${formatEur(delta)}`,
    };
  }

  if (goal.type === 'adoption_rate') {
    const actual = calculateSubscriptionRate({
      year: targetYear,
      serviceFilter,
      services,
      entities,
      scenario,
    });
    const delta = actual - goal.targetValue;
    const isAchieved = actual >= goal.targetValue;
    const progress =
      goal.targetValue <= 0 ? 100 : clampPct((actual / goal.targetValue) * 100);
    const status: GoalEvaluationStatus = isAchieved
      ? 'atteint'
      : progress >= 80
      ? 'proche'
      : 'non_atteint';

    return {
      goal,
      actualValue: actual,
      targetValue: goal.targetValue,
      progressPercent: progress,
      status,
      formattedActual: `${actual.toFixed(1)}%`,
      formattedTarget: `${goal.targetValue.toFixed(0)}%`,
      formattedDelta: `${delta >= 0 ? '+' : ''}${delta.toFixed(1)} pts`,
    };
  }

  if (goal.type === 'cost_per_capita') {
    const cost = calculateAnnualCosts({
      year: targetYear,
      startYear,
      costs,
      serviceFilter,
      indexationRate: scenario.indexationRate,
    });
    const pop = calculateCoveredPopulation(entities, serviceFilter);
    if (pop <= 0) {
      return {
        goal,
        actualValue: null,
        targetValue: goal.targetValue,
        progressPercent: 0,
        status: 'non_atteint',
        formattedActual: '—',
        formattedTarget: `${formatEur(goal.targetValue, 2)}/hab`,
        formattedDelta: 'Aucune pop. active',
      };
    }
    const actual = cost / pop;
    const delta = goal.targetValue - actual; // positive when under budget
    const isAchieved = actual <= goal.targetValue;
    const progress = isAchieved
      ? 100
      : actual > 0
      ? clampPct((goal.targetValue / actual) * 100)
      : 0;
    const status: GoalEvaluationStatus = isAchieved
      ? 'atteint'
      : progress >= 80
      ? 'proche'
      : 'non_atteint';

    return {
      goal,
      actualValue: actual,
      targetValue: goal.targetValue,
      progressPercent: progress,
      status,
      formattedActual: `${formatEur(actual, 2)}/hab`,
      formattedTarget: `${formatEur(goal.targetValue, 2)}/hab`,
      formattedDelta: isAchieved
        ? `${formatEur(delta, 2)} sous le plafond`
        : `+${formatEur(Math.abs(delta), 2)} au-dessus`,
    };
  }

  // break_even_year
  const years = getProjectionYears(startYear, endYear);
  let breakEvenYear: number | null = null;
  for (const year of years) {
    const rev = calculateAnnualRevenue({
      year,
      startYear,
      services: scopedServices,
      entities,
      tariffs,
      scenario,
    }).totalRevenue;
    const cost = calculateAnnualCosts({
      year,
      startYear,
      costs,
      serviceFilter,
      indexationRate: scenario.indexationRate,
    });
    if (rev - cost >= 0) {
      breakEvenYear = year;
      break;
    }
  }

  if (breakEvenYear === null) {
    return {
      goal,
      actualValue: null,
      targetValue: goal.targetValue,
      progressPercent: 10,
      status: 'non_atteint',
      formattedActual: 'Non atteint',
      formattedTarget: `≤ ${goal.targetValue}`,
      formattedDelta: `Non atteint sur ${startYear}–${endYear}`,
    };
  }

  const isAchieved = breakEvenYear <= goal.targetValue;
  const diffYears = breakEvenYear - goal.targetValue;
  const status: GoalEvaluationStatus = isAchieved
    ? 'atteint'
    : diffYears === 1
    ? 'proche'
    : 'non_atteint';

  return {
    goal,
    actualValue: breakEvenYear,
    targetValue: goal.targetValue,
    progressPercent: isAchieved ? 100 : Math.max(25, 100 - diffYears * 20),
    status,
    formattedActual: `${breakEvenYear}`,
    formattedTarget: `≤ ${goal.targetValue}`,
    formattedDelta: isAchieved
      ? diffYears === 0
        ? "À l'échéance"
        : `${Math.abs(diffYears)} an(s) d'avance`
      : `+${diffYears} an(s) de retard`,
  };
}

export function evaluateScenarioGoals(
  goals: ScenarioGoal[],
  ctx: Parameters<typeof evaluateScenarioGoal>[1]
): {
  results: GoalEvaluationResult[];
  achievedCount: number;
  totalCount: number;
} {
  const results = goals.map((goal) => evaluateScenarioGoal(goal, ctx));
  return {
    results,
    achievedCount: results.filter((r) => r.status === 'atteint').length,
    totalCount: results.length,
  };
}
