'use client';

import { useMemo, useState } from 'react';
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
import { GitCompareArrows } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ChartContainer } from '@/components/ui/chart';
import { useScenarioStore, type Scenario } from '@/hooks/use-scenario-store';
import { useServiceStore } from '@/hooks/use-service-store';
import { useEntityStore } from '@/hooks/use-entity-store';
import { useTariffStore } from '@/hooks/use-tariff-store';
import { useCostStore } from '@/hooks/use-cost-store';
import {
  ALL_SERVICES_LABEL,
  calculateAnnualCosts,
  calculateAnnualRevenue,
  getProjectionYears,
} from '@/lib/projections';

const COMPARISON_COLORS = ['#2563eb', '#16a34a', '#ea580c'];
const CURRENT_SCENARIO_ID = '__current__';

type ComparedScenario = {
  id: string;
  label: string;
  color: string;
  scenario: Scenario;
  startYear: number;
  endYear: number;
};

const formatEuro = (value: number) =>
  value.toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });

export function ScenarioComparator() {
  const { scenario, startYear, endYear, savedScenarios } = useScenarioStore();
  const { services } = useServiceStore();
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs } = useCostStore();

  const [selectedIds, setSelectedIds] = useState<string[]>([CURRENT_SCENARIO_ID]);

  const serviceNames = useMemo(() => services.map((s) => s.name), [services]);

  const allCandidates = useMemo<ComparedScenario[]>(() => {
    const current: ComparedScenario = {
      id: CURRENT_SCENARIO_ID,
      label: 'Scénario actif',
      color: COMPARISON_COLORS[0],
      scenario,
      startYear,
      endYear,
    };

    const saved = savedScenarios.map((s, idx) => ({
      id: s.id,
      label: s.name,
      color: COMPARISON_COLORS[(idx + 1) % COMPARISON_COLORS.length],
      scenario: s.scenario,
      startYear: s.startYear,
      endYear: s.endYear,
    }));

    return [current, ...saved];
  }, [scenario, startYear, endYear, savedScenarios]);

  const effectiveSelected = useMemo(() => {
    const valid = allCandidates.filter((c) => selectedIds.includes(c.id));
    if (valid.length === 0) return [allCandidates[0]];
    return valid.slice(0, 3).map((c, idx) => ({
      ...c,
      color: COMPARISON_COLORS[idx % COMPARISON_COLORS.length],
    }));
  }, [allCandidates, selectedIds]);

  const toggleScenario = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const { chartData, tableRows } = useMemo(() => {
    const minYear = Math.min(...effectiveSelected.map((s) => s.startYear));
    const maxYear = Math.max(...effectiveSelected.map((s) => s.endYear));
    const years = getProjectionYears(minYear, maxYear);

    const seriesData = years.map((year) => {
      const point: Record<string, number> = { year };
      effectiveSelected.forEach((item) => {
        if (year >= item.startYear && year <= item.endYear) {
          const rev = calculateAnnualRevenue({
            year,
            startYear: item.startYear,
            services: serviceNames,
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

    const rows = effectiveSelected.map((item) => {
      const itemYears = getProjectionYears(item.startYear, item.endYear);
      let cumulativeNet = 0;
      let breakEvenYear: number | null = null;
      let endRevenue = 0;
      let endCost = 0;

      itemYears.forEach((year) => {
        const rev = calculateAnnualRevenue({
          year,
          startYear: item.startYear,
          services: serviceNames,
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
        const net = rev - cost;
        cumulativeNet += net;
        if (breakEvenYear === null && net >= 0) {
          breakEvenYear = year;
        }
        if (year === item.endYear) {
          endRevenue = rev;
          endCost = cost;
        }
      });

      return {
        ...item,
        endRevenue,
        endCost,
        endNet: endRevenue - endCost,
        cumulativeNet,
        breakEvenYear,
      };
    });

    return { chartData: seriesData, tableRows: rows };
  }, [effectiveSelected, serviceNames, entities, tariffs, costs]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <GitCompareArrows className="h-5 w-5 text-primary" />
          <CardTitle>Comparateur de scénarios</CardTitle>
        </div>
        <CardDescription>
          Sélectionnez jusqu&apos;à 3 scénarios (actif + enregistrés) pour comparer l&apos;évolution du résultat net, les montants en fin de période et le point mort.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap gap-3">
          {allCandidates.map((candidate) => {
            const isChecked = effectiveSelected.some((s) => s.id === candidate.id);
            const matched = effectiveSelected.find((s) => s.id === candidate.id);
            return (
              <label
                key={candidate.id}
                className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm cursor-pointer hover:bg-muted/50"
              >
                <Checkbox
                  checked={isChecked}
                  onCheckedChange={() => toggleScenario(candidate.id)}
                />
                {matched && (
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: matched.color }}
                  />
                )}
                <span>{candidate.label}</span>
              </label>
            );
          })}
        </div>

        {savedScenarios.length === 0 && (
          <p className="text-xs text-muted-foreground">
            Astuce : enregistrez au moins un scénario dans le panneau « Constructeur de scénarios » pour le comparer côte à côte avec le scénario actif.
          </p>
        )}

        <ChartContainer config={{}} className="h-[280px] w-full">
          <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="year" />
            <YAxis tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`} />
            <RechartsTooltip
              formatter={(value: number, name: string) => [formatEuro(value), name]}
            />
            <Legend />
            <ReferenceLine y={0} stroke="#666" strokeDasharray="3 3" />
            {effectiveSelected.map((item) => (
              <Line
                key={item.id}
                type="monotone"
                dataKey={item.id}
                name={item.label}
                stroke={item.color}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls={false}
              />
            ))}
          </LineChart>
        </ChartContainer>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Scénario</TableHead>
                <TableHead>Période</TableHead>
                <TableHead className="text-right">Recettes fin</TableHead>
                <TableHead className="text-right">Coûts fin</TableHead>
                <TableHead className="text-right">Résultat fin</TableHead>
                <TableHead className="text-right">Cumul net</TableHead>
                <TableHead className="text-center">Point mort</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableRows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span>{row.label}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.startYear}–{row.endYear}
                  </TableCell>
                  <TableCell className="text-right">{formatEuro(row.endRevenue)}</TableCell>
                  <TableCell className="text-right">{formatEuro(row.endCost)}</TableCell>
                  <TableCell
                    className={`text-right font-medium ${
                      row.endNet >= 0
                        ? 'text-green-600 dark:text-green-500'
                        : 'text-orange-600 dark:text-orange-400'
                    }`}
                  >
                    {formatEuro(row.endNet)}
                  </TableCell>
                  <TableCell
                    className={`text-right font-semibold ${
                      row.cumulativeNet >= 0
                        ? 'text-green-600 dark:text-green-500'
                        : 'text-orange-600 dark:text-orange-400'
                    }`}
                  >
                    {formatEuro(row.cumulativeNet)}
                  </TableCell>
                  <TableCell className="text-center">
                    {row.breakEvenYear ? (
                      <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-200">
                        {row.breakEvenYear}
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Non atteint</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
