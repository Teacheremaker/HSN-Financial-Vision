'use client';

import { useMemo, useState } from 'react';
import { CalendarRange, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { SavedScenario } from '@/hooks/use-scenario-store';
import { getProjectionYears, type AdoptionMilestones } from '@/lib/projections';

type Props = {
  savedScenario: SavedScenario;
  services: { name: string; color: string }[];
  onUpdateMilestones: (milestones: AdoptionMilestones) => void;
};

export function ScenarioMilestonesPanel({
  savedScenario,
  services,
  onUpdateMilestones,
}: Props) {
  const years = useMemo(
    () => getProjectionYears(savedScenario.startYear, savedScenario.endYear),
    [savedScenario.startYear, savedScenario.endYear]
  );

  const [selectedService, setSelectedService] = useState(services[0]?.name ?? '');
  const [selectedYear, setSelectedYear] = useState<number>(
    years[Math.min(1, years.length - 1)] ?? savedScenario.startYear
  );
  const [rateValue, setRateValue] = useState('25');

  const milestones = useMemo(
    () => savedScenario.scenario.adoptionMilestones ?? {},
    [savedScenario.scenario.adoptionMilestones]
  );

  const entries = useMemo(() => {
    const list: { service: string; year: number; rate: number }[] = [];
    for (const [service, byYear] of Object.entries(milestones)) {
      for (const [yearStr, rate] of Object.entries(byYear)) {
        list.push({ service, year: Number(yearStr), rate });
      }
    }
    return list.sort((a, b) => a.service.localeCompare(b.service) || a.year - b.year);
  }, [milestones]);

  const handleAdd = () => {
    const service = selectedService || services[0]?.name;
    const rate = Math.max(0, Math.min(100, Math.round(Number(rateValue) || 0)));
    if (!service) return;

    const next: AdoptionMilestones = {
      ...milestones,
      [service]: {
        ...(milestones[service] ?? {}),
        [selectedYear]: rate,
      },
    };
    onUpdateMilestones(next);
  };

  const handleRemove = (service: string, year: number) => {
    const serviceMap = { ...(milestones[service] ?? {}) };
    delete serviceMap[year];
    const next: AdoptionMilestones = { ...milestones };
    if (Object.keys(serviceMap).length === 0) {
      delete next[service];
    } else {
      next[service] = serviceMap;
    }
    onUpdateMilestones(next);
  };

  const colorMap = useMemo(
    () => new Map(services.map((s) => [s.name, s.color])),
    [services]
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <CalendarRange className="h-4 w-4 text-primary" />
          <CardTitle className="text-base">
            Paliers d&apos;adoption par année
          </CardTitle>
        </div>
        <CardDescription>
          Définissez une montée en charge progressive (remplace le taux fixe à partir de l&apos;année indiquée).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {entries.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Aucun palier défini : le taux fixe du curseur s&apos;applique sur toute la période.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {entries.map((entry) => (
              <Badge
                key={`${entry.service}-${entry.year}`}
                variant="outline"
                className="gap-1.5 py-1 pr-1.5"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: colorMap.get(entry.service) ?? '#2563eb' }}
                />
                <span className="font-medium">{entry.service}</span>
                <span className="text-muted-foreground">{entry.year} :</span>
                <span>{entry.rate}%</span>
                {!savedScenario.locked && (
                  <button
                    type="button"
                    onClick={() => handleRemove(entry.service, entry.year)}
                    className="ml-0.5 text-destructive hover:opacity-80"
                    title="Supprimer ce palier"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </Badge>
            ))}
          </div>
        )}

        {!savedScenario.locked && services.length > 0 && (
          <div className="flex flex-wrap items-end gap-2 pt-2 border-t">
            <div className="space-y-1">
              <Label className="text-xs">Service</Label>
              <Select
                value={selectedService || services[0].name}
                onValueChange={setSelectedService}
              >
                <SelectTrigger className="h-8 w-[120px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {services.map((s) => (
                    <SelectItem key={s.name} value={s.name}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">À partir de</Label>
              <Select
                value={String(selectedYear)}
                onValueChange={(v) => setSelectedYear(Number(v))}
              >
                <SelectTrigger className="h-8 w-[90px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Taux (%)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={rateValue}
                onChange={(e) => setRateValue(e.target.value)}
                className="h-8 w-20 text-xs"
              />
            </div>
            <Button type="button" size="sm" onClick={handleAdd} className="h-8">
              <Plus className="mr-1 h-3.5 w-3.5" />
              Ajouter
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
