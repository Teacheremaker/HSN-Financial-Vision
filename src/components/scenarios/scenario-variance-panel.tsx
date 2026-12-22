'use client';

import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  ReferenceLine,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Scale } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ChartContainer } from '@/components/ui/chart';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { SavedScenario } from '@/hooks/use-scenario-store';
import { calculateScenarioVariance } from '@/lib/projections';
import type { Entity, OperationalCost, Tariff } from '@/types';

type Props = {
  scenarios: SavedScenario[];
  services: string[];
  entities: Entity[];
  tariffs: Tariff[];
  costs: OperationalCost[];
};

const formatEuro = (v: number) =>
  v.toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });

export function ScenarioVariancePanel({
  scenarios,
  services,
  entities,
  tariffs,
  costs,
}: Props) {
  const [baseId, setBaseId] = useState(scenarios[0]?.id ?? '');
  const [targetId, setTargetId] = useState(scenarios[1]?.id ?? scenarios[0]?.id ?? '');

  const baseScenario = scenarios.find((s) => s.id === baseId) ?? scenarios[0];
  const targetScenario =
    scenarios.find((s) => s.id === targetId) ?? scenarios[1] ?? scenarios[0];

  const variance = useMemo(() => {
    if (!baseScenario || !targetScenario) return null;
    const year = Math.min(baseScenario.endYear, targetScenario.endYear);
    return {
      year,
      ...calculateScenarioVariance({
        year,
        startYear: baseScenario.startYear,
        services,
        entities,
        tariffs,
        costs,
        baseScenario: baseScenario.scenario,
        targetScenario: targetScenario.scenario,
      }),
    };
  }, [baseScenario, targetScenario, services, entities, tariffs, costs]);

  if (scenarios.length < 2 || !variance) return null;

  const chartData = [
    { name: 'Effet adoption', value: Math.round(variance.adoptionEffect), color: '#2563eb' },
    { name: 'Effet tarifs', value: Math.round(variance.priceEffect), color: '#16a34a' },
    { name: 'Effet coûts', value: Math.round(variance.costEffect), color: '#ea580c' },
    { name: 'Écart total', value: Math.round(variance.totalDelta), color: '#6366f1' },
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-primary" />
          <CardTitle className="text-base">
            Analyse d&apos;écart entre deux scénarios (effet prix / adoption / coûts)
          </CardTitle>
        </div>
        <CardDescription>
          Décomposition de la différence de résultat net en {variance.year}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs">Scénario de référence (A)</Label>
            <Select value={baseScenario.id} onValueChange={setBaseId}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {scenarios.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Scénario comparé (B)</Label>
            <Select value={targetScenario.id} onValueChange={setTargetId}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {scenarios.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <ChartContainer config={{}} className="h-[220px] w-full">
          <BarChart data={chartData} margin={{ top: 5, right: 16, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" />
            <YAxis tickFormatter={(v) => `€${(v / 1000).toFixed(0)}k`} />
            <RechartsTooltip
              formatter={(value: number) => [formatEuro(value), 'Impact']}
            />
            <ReferenceLine y={0} stroke="#666" strokeDasharray="3 3" />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {chartData.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
