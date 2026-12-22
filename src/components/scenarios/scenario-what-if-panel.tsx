'use client';

import { useMemo, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { SavedScenario } from '@/hooks/use-scenario-store';
import { getCompoundFactor, getTariffPriceForEntity } from '@/lib/projections';
import type { Entity, Tariff } from '@/types';

type Props = {
  savedScenario: SavedScenario;
  services: string[];
  entities: Entity[];
  tariffs: Tariff[];
};

const formatEuro = (v: number) =>
  v.toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });

export function ScenarioWhatIfPanel({
  savedScenario,
  services,
  entities,
  tariffs,
}: Props) {
  const [selectedEntityId, setSelectedEntityId] = useState<string>(
    entities[0]?.id ?? ''
  );
  const [selectedService, setSelectedService] = useState<string>(
    services[0] ?? ''
  );
  const [action, setAction] = useState<'add' | 'remove'>('add');

  const simulation = useMemo(() => {
    const entity = entities.find((e) => e.id === selectedEntityId);
    const service = selectedService || services[0];
    if (!entity || !service) return null;

    const basePrice = getTariffPriceForEntity(entity, service, tariffs);
    const factor = getCompoundFactor(
      savedScenario.scenario.priceIncrease,
      savedScenario.endYear,
      savedScenario.startYear
    );
    const projectedPrice = basePrice * factor;
    const isAlreadySubscribed =
      entity.statut === 'Actif' &&
      entity.services.some((s) => s.name === service);

    const delta =
      action === 'add'
        ? isAlreadySubscribed
          ? 0
          : projectedPrice
        : isAlreadySubscribed
        ? -projectedPrice
        : 0;

    return {
      entity,
      service,
      basePrice,
      projectedPrice,
      isAlreadySubscribed,
      delta,
      perCapita: entity.population > 0 ? projectedPrice / entity.population : 0,
    };
  }, [selectedEntityId, selectedService, action, entities, services, tariffs, savedScenario]);

  const sortedEntities = useMemo(
    () =>
      [...entities]
        .sort((a, b) => (b.population || 0) - (a.population || 0))
        .slice(0, 120),
    [entities]
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-primary" />
          <CardTitle className="text-base">
            Simulation &laquo; Et si… ? &raquo; par collectivité
          </CardTitle>
        </div>
        <CardDescription>
          Mesurez l&apos;impact immédiat de l&apos;adhésion ou du retrait d&apos;une collectivité en {savedScenario.endYear}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Collectivité (top 120 par population)</Label>
            <Select
              value={selectedEntityId}
              onValueChange={setSelectedEntityId}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Choisir une collectivité" />
              </SelectTrigger>
              <SelectContent>
                {sortedEntities.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.nom} ({e.population.toLocaleString('fr-FR')} hab.)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Hypothèse</Label>
            <Select
              value={action}
              onValueChange={(v) => setAction(v as 'add' | 'remove')}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="add">Adhésion (+)</SelectItem>
                <SelectItem value="remove">Départ (−)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Service concerné</Label>
          <Select
            value={selectedService || services[0] || ''}
            onValueChange={setSelectedService}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {services.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {simulation && (
          <div className="rounded-md border bg-muted/30 p-3 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-sm">{simulation.entity.nom}</span>
              <Badge variant={simulation.isAlreadySubscribed ? 'default' : 'secondary'}>
                {simulation.isAlreadySubscribed ? 'Déjà adhérente' : 'Non adhérente'}
              </Badge>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Tarif de base ({simulation.service})</span>
              <span className="font-medium text-foreground">
                {formatEuro(simulation.basePrice)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Tarif projeté {savedScenario.endYear}</span>
              <span className="font-medium text-foreground">
                {formatEuro(simulation.projectedPrice)} ({simulation.perCapita.toFixed(2)} €/hab)
              </span>
            </div>
            <div className="flex justify-between pt-1.5 border-t font-semibold">
              <span>Impact net estimé ({savedScenario.endYear})</span>
              <span
                className={
                  simulation.delta > 0
                    ? 'text-green-600 dark:text-green-500'
                    : simulation.delta < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-muted-foreground'
                }
              >
                {simulation.delta > 0 ? '+' : ''}
                {formatEuro(simulation.delta)}
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
