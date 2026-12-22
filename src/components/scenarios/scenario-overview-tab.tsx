'use client';

import { useMemo } from 'react';
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { ArrowUpRight, Lock, Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ChartContainer } from '@/components/ui/chart';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  SCENARIO_STATUS_META,
  type SavedScenario,
} from '@/hooks/use-scenario-store';
import { evaluateScenarioGoals } from '@/lib/goals';
import {
  ALL_SERVICES_LABEL,
  calculateAnnualCosts,
  calculateAnnualRevenue,
  getProjectionYears,
} from '@/lib/projections';
import type { Entity, OperationalCost, Tariff } from '@/types';

type ScenarioOverviewTabProps = {
  scenarios: SavedScenario[];
  services: string[];
  entities: Entity[];
  tariffs: Tariff[];
  costs: OperationalCost[];
  onOpenScenario: (id: string) => void;
  onActivateScenario: (id: string) => void;
};

const formatEuro = (value: number) =>
  value.toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });

export function ScenarioOverviewTab({
  scenarios,
  services,
  entities,
  tariffs,
  costs,
  onOpenScenario,
  onActivateScenario,
}: ScenarioOverviewTabProps) {
  const { chartData, rows } = useMemo(() => {
    if (scenarios.length === 0) return { chartData: [], rows: [] };

    const minYear = Math.min(...scenarios.map((s) => s.startYear));
    const maxYear = Math.max(...scenarios.map((s) => s.endYear));
    const years = getProjectionYears(minYear, maxYear);

    const series = years.map((year) => {
      const point: Record<string, number> = { year };
      scenarios.forEach((item) => {
        if (year >= item.startYear && year <= item.endYear) {
          const rev = calculateAnnualRevenue({
            year,
            startYear: item.startYear,
            services,
            entities,
            tariffs,
            scenario: item.scenario,
          }).totalRevenue;
          const cost = calculateAnnualCosts({
            year,
            startYear: item.startYear,
            costs,
            serviceFilter: ALL_SERVICES_LABEL,
            indexationRate: item.scenario.indexationRate,
          });
          point[item.id] = Math.round(rev - cost);
        }
      });
      return point;
    });

    const summaryRows = scenarios.map((item) => {
      const endRev = calculateAnnualRevenue({
        year: item.endYear,
        startYear: item.startYear,
        services,
        entities,
        tariffs,
        scenario: item.scenario,
      }).totalRevenue;
      const endCost = calculateAnnualCosts({
        year: item.endYear,
        startYear: item.startYear,
        costs,
        serviceFilter: ALL_SERVICES_LABEL,
        indexationRate: item.scenario.indexationRate,
      });
      const goalEval = evaluateScenarioGoals(item.goals, {
        startYear: item.startYear,
        endYear: item.endYear,
        scenario: item.scenario,
        services,
        entities,
        tariffs,
        costs,
      });

      return {
        item,
        endRev,
        endCost,
        endNet: endRev - endCost,
        goalEval,
      };
    });

    return { chartData: series, rows: summaryRows };
  }, [scenarios, services, entities, tariffs, costs]);

  if (scenarios.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Vue globale des scénarios</CardTitle>
          <CardDescription>
            Créez votre premier scénario (vierge ou depuis un modèle Prudent / Équilibre / Ambitieux) pour commencer à comparer vos trajectoires et objectifs.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Comparaison des résultats nets</CardTitle>
          <CardDescription>
            Évolution du résultat net annuel pour l&apos;ensemble de vos scénarios enregistrés.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={{}} className="h-[300px] w-full">
            <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="year" />
              <YAxis tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`} />
              <RechartsTooltip
                formatter={(value: number, name: string) => [formatEuro(value), name]}
              />
              <Legend />
              <ReferenceLine y={0} stroke="#666" strokeDasharray="3 3" />
              {scenarios.map((item) => (
                <Line
                  key={item.id}
                  type="monotone"
                  dataKey={item.id}
                  name={item.name}
                  stroke={item.color}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls={false}
                />
              ))}
            </LineChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tableau récapitulatif &amp; décisions</CardTitle>
          <CardDescription>
            Classement, note, statut de validation et avancement des objectifs par scénario.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Scénario</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead>Objectifs</TableHead>
                  <TableHead className="text-right">Recettes fin</TableHead>
                  <TableHead className="text-right">Résultat fin</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(({ item, endRev, endNet, goalEval }) => {
                  const statusMeta = SCENARIO_STATUS_META[item.status];
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <button
                            type="button"
                            onClick={() => onOpenScenario(item.id)}
                            className="hover:underline text-left flex items-center gap-1.5"
                          >
                            {item.name}
                            {item.locked && (
                              <Lock className="h-3 w-3 text-muted-foreground" />
                            )}
                          </button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={statusMeta.className}>
                          {statusMeta.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-0.5">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          <span className="text-sm">{item.rating}/5</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {goalEval.totalCount > 0 ? (
                          <Badge
                            variant={
                              goalEval.achievedCount === goalEval.totalCount
                                ? 'default'
                                : 'secondary'
                            }
                            className={
                              goalEval.achievedCount === goalEval.totalCount
                                ? 'bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-200'
                                : ''
                            }
                          >
                            {goalEval.achievedCount}/{goalEval.totalCount}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">{formatEuro(endRev)}</TableCell>
                      <TableCell
                        className={`text-right font-semibold ${
                          endNet >= 0
                            ? 'text-green-600 dark:text-green-500'
                            : 'text-orange-600 dark:text-orange-400'
                        }`}
                      >
                        {formatEuro(endNet)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onOpenScenario(item.id)}
                          >
                            Ouvrir
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => onActivateScenario(item.id)}
                            title="Charger sur le tableau de bord"
                          >
                            <ArrowUpRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
