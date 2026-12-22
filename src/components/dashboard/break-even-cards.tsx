'use client';

import { useMemo } from 'react';
import { Target, Users } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useScenarioStore } from '@/hooks/use-scenario-store';
import { useServiceStore } from '@/hooks/use-service-store';
import { useEntityStore } from '@/hooks/use-entity-store';
import { useTariffStore } from '@/hooks/use-tariff-store';
import { useCostStore } from '@/hooks/use-cost-store';
import {
  calculateServiceBreakEven,
  getProjectionYears,
} from '@/lib/projections';

const formatEuro = (value: number, decimals = 0) =>
  value.toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

export function BreakEvenCards() {
  const { scenario, startYear, endYear } = useScenarioStore();
  const { services } = useServiceStore();
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs, allocation } = useCostStore();

  const metrics = useMemo(() => {
    const years = getProjectionYears(startYear, endYear);
    const serviceNames = services.map((s) => s.name);
    const breakEvenList = calculateServiceBreakEven({
      years,
      startYear,
      services: serviceNames,
      entities,
      tariffs,
      costs,
      scenario,
      allocation,
    });
    const colorMap = new Map(services.map((s) => [s.name, s.color]));
    return breakEvenList.map((item) => ({
      ...item,
      color: colorMap.get(item.service) ?? '#0077b6',
    }));
  }, [scenario, startYear, endYear, services, entities, tariffs, costs, allocation]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Target className="h-5 w-5 text-primary" />
          <CardTitle>Seuil de rentabilité &amp; indicateurs par habitant</CardTitle>
        </div>
        <CardDescription>
          Année du point mort (résultat ≥ 0) et ratios moyens en {endYear} rapportés à la population active couverte.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((m) => (
            <div
              key={m.service}
              className="rounded-lg border p-3.5 space-y-2.5 bg-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: m.color }}
                  />
                  <span className="font-semibold text-sm truncate">
                    {m.service}
                  </span>
                </div>
                {m.breakEvenYear ? (
                  <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-200 shrink-0">
                    Rentable {m.breakEvenYear}
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="shrink-0">
                    Déficitaire
                  </Badge>
                )}
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    Pop. couverte
                  </span>
                  <span className="font-medium text-foreground">
                    {m.coveredPopulation.toLocaleString('fr-FR')} hab.
                  </span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Recette / hab. ({endYear})</span>
                  <span className="font-medium text-foreground">
                    {m.coveredPopulation > 0 ? `${formatEuro(m.revenuePerCapita, 2)}` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Coût / hab. ({endYear})</span>
                  <span className="font-medium text-foreground">
                    {m.coveredPopulation > 0 ? `${formatEuro(m.costPerCapita, 2)}` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t text-muted-foreground">
                  <span>Résultat cumulé</span>
                  <span
                    className={
                      m.cumulativeResult >= 0
                        ? 'font-semibold text-green-600 dark:text-green-500'
                        : 'font-semibold text-orange-600 dark:text-orange-400'
                    }
                  >
                    {formatEuro(m.cumulativeResult)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
