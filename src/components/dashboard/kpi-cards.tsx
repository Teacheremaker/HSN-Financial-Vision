'use client';

import { useMemo, useState, useEffect } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Euro,
  Users,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { KpiData } from '@/types';
import {
  useScenarioStore,
  initialScenarioState,
} from '@/hooks/use-scenario-store';
import { useChartFilterStore } from '@/hooks/use-chart-filter-store';
import { useServiceStore } from '@/hooks/use-service-store';
import { useEntityStore } from '@/hooks/use-entity-store';
import { useTariffStore } from '@/hooks/use-tariff-store';
import { useCostStore } from '@/hooks/use-cost-store';
import {
  ALL_SERVICES_LABEL,
  calculateAnnualCosts,
  calculateAnnualRevenue,
  calculateSubscriptionRate,
} from '@/lib/projections';

const KpiCard = ({ kpi }: { kpi: KpiData }) => {
  const isGoodChange = kpi.changeType === 'increase';
  const ChangeIcon = isGoodChange ? ArrowUpRight : ArrowDownRight;
  const changeColor = isGoodChange
    ? 'text-green-600 dark:text-green-500'
    : 'text-red-600 dark:text-red-500';

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{kpi.name}</CardTitle>
        <kpi.icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{kpi.value}</div>
        <p className={`text-xs ${changeColor} flex items-center`}>
          <ChangeIcon className="h-3 w-3 mr-1" />
          {kpi.change}
        </p>
      </CardContent>
    </Card>
  );
};

export function KpiCards() {
  const { scenario, startYear, endYear } = useScenarioStore();
  const { selectedService } = useChartFilterStore();
  const { services: serviceDefinitions } = useServiceStore();
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs } = useCostStore();
  const [revenueYear, setRevenueYear] = useState(startYear);
  const [costYear, setCostYear] = useState(startYear);

  const serviceNames = useMemo(() => serviceDefinitions.map((s) => s.name), [serviceDefinitions]);

  useEffect(() => {
    if (revenueYear < startYear || revenueYear > endYear) {
      setRevenueYear(startYear);
    }
  }, [revenueYear, startYear, endYear]);

  useEffect(() => {
    if (costYear < startYear || costYear > endYear) {
      setCostYear(startYear);
    }
  }, [costYear, startYear, endYear]);

  const dynamicKpiData = useMemo(() => {
    const servicesForFilter =
      selectedService === ALL_SERVICES_LABEL
        ? serviceNames
        : serviceNames.includes(selectedService)
        ? [selectedService]
        : [];

    const currentRevenue = calculateAnnualRevenue({
      year: revenueYear,
      startYear,
      services: servicesForFilter,
      entities,
      tariffs,
      scenario,
    });
    const currentCost = calculateAnnualCosts({
      year: costYear,
      startYear,
      costs,
      serviceFilter: selectedService,
      indexationRate: scenario.indexationRate,
    });

    const initialRevenue = calculateAnnualRevenue({
      year: startYear,
      startYear,
      services: servicesForFilter,
      entities,
      tariffs,
      scenario: initialScenarioState,
    });
    const initialCost = calculateAnnualCosts({
      year: startYear,
      startYear,
      costs,
      serviceFilter: selectedService,
      indexationRate: initialScenarioState.indexationRate,
    });

    const revenueChange =
      initialRevenue.totalRevenue > 0
        ? (currentRevenue.totalRevenue / initialRevenue.totalRevenue - 1) * 100
        : currentRevenue.totalRevenue > 0
        ? 100
        : 0;
    const revenueChangeText = `${
      revenueChange >= 0 ? '+' : ''
    }${revenueChange.toFixed(1)}% depuis le scénario initial`;

    const costChange =
      initialCost > 0
        ? (currentCost / initialCost - 1) * 100
        : currentCost > 0
        ? 100
        : 0;
    const costChangeText = `${costChange >= 0 ? '+' : ''}${costChange.toFixed(
      1
    )}% depuis le scénario initial`;

    const currentSubscriptionRate = calculateSubscriptionRate({
      year: endYear,
      serviceFilter: selectedService,
      services: serviceNames,
      entities,
      scenario,
    });
    const initialSubscriptionRate = calculateSubscriptionRate({
      year: startYear,
      serviceFilter: selectedService,
      services: serviceNames,
      entities,
      scenario: initialScenarioState,
    });
    const subscriptionChange = currentSubscriptionRate - initialSubscriptionRate;
    const subscriptionChangeText = `${
      subscriptionChange >= 0 ? '+' : ''
    }${subscriptionChange.toFixed(1)} pts depuis ${startYear}`;

    const serviceName =
      selectedService === ALL_SERVICES_LABEL ? '' : ` ${selectedService}`;
    const adoptionTitle =
      selectedService === ALL_SERVICES_LABEL
        ? "Taux d'adoption (global)"
        : `Taux d'adoption ${selectedService}`;

    const revenueKpiName = (
      <div className="flex w-full items-center justify-between">
        <span>
          Revenu total{serviceName} ({revenueYear})
        </span>
        <div className="-mr-2 flex items-center">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 rounded-full"
            onClick={(e) => {
              e.stopPropagation();
              setRevenueYear((y) => Math.max(startYear, y - 1));
            }}
            disabled={revenueYear <= startYear}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 rounded-full"
            onClick={(e) => {
              e.stopPropagation();
              setRevenueYear((y) => Math.min(endYear, y + 1));
            }}
            disabled={revenueYear >= endYear}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );

    const costKpiName = (
      <div className="flex w-full items-center justify-between">
        <span>
          Coût opérationnel{serviceName} ({costYear})
        </span>
        <div className="-mr-2 flex items-center">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 rounded-full"
            onClick={(e) => {
              e.stopPropagation();
              setCostYear((y) => Math.max(startYear, y - 1));
            }}
            disabled={costYear <= startYear}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 rounded-full"
            onClick={(e) => {
              e.stopPropagation();
              setCostYear((y) => Math.min(endYear, y + 1));
            }}
            disabled={costYear >= endYear}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );

    const kpis: KpiData[] = [
      {
        name: revenueKpiName,
        value: (
          <div className="flex items-baseline gap-2">
            <span>
              €{currentRevenue.totalRevenue.toLocaleString('fr-FR', {
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
              })}
            </span>
            {currentRevenue.adoptionRevenue > 1 && (
              <span className="text-sm font-medium text-green-600 dark:text-green-500">
                (+€{currentRevenue.adoptionRevenue.toLocaleString('fr-FR', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })})
              </span>
            )}
          </div>
        ),
        change: revenueChangeText,
        changeType: revenueChange >= 0 ? 'increase' : 'decrease',
        icon: Euro,
      },
      {
        name: adoptionTitle,
        value: `${currentSubscriptionRate.toFixed(0)}%`,
        change: subscriptionChangeText,
        changeType: subscriptionChange >= 0 ? 'increase' : 'decrease',
        icon: Users,
      },
      {
        name: costKpiName,
        value: `€${currentCost.toLocaleString('fr-FR', {
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
        })}`,
        change: costChangeText,
        changeType: currentCost <= initialCost ? 'increase' : 'decrease',
        icon: ArrowDownRight,
      },
    ];

    return kpis;
  }, [
    scenario,
    selectedService,
    costs,
    startYear,
    endYear,
    entities,
    tariffs,
    revenueYear,
    costYear,
    serviceNames,
  ]);

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {dynamicKpiData.map((kpi, index) => (
        <KpiCard key={index} kpi={kpi} />
      ))}
    </div>
  );
}
