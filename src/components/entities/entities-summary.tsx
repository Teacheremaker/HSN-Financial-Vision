'use client';

import { useMemo } from 'react';
import { Building2, Euro, ShieldCheck, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { calculateEntitiesSummary } from '@/lib/projections';
import type { Entity, Tariff } from '@/types';

type EntitiesSummaryProps = {
  entities: Entity[];
  tariffs: Tariff[];
  year: number;
};

export function EntitiesSummary({ entities, tariffs, year }: EntitiesSummaryProps) {
  const summary = useMemo(
    () => calculateEntitiesSummary({ entities, tariffs, year }),
    [entities, tariffs, year]
  );

  const coveragePct =
    summary.totalPopulation > 0
      ? Math.round((summary.coveredPopulation / summary.totalPopulation) * 100)
      : 0;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Entités</CardTitle>
          <Building2 className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{summary.totalEntities}</div>
          <p className="text-xs text-muted-foreground">
            {summary.activeEntities} actives · {summary.inactiveEntities} inactives
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Population couverte</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {summary.coveredPopulation.toLocaleString('fr-FR')}
          </div>
          <p className="text-xs text-muted-foreground">
            {coveragePct}% des {summary.totalPopulation.toLocaleString('fr-FR')} hab.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Recettes de base ({year})</CardTitle>
          <Euro className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {summary.totalAnnualBaseRevenue.toLocaleString('fr-FR', {
              style: 'currency',
              currency: 'EUR',
              maximumFractionDigits: 0,
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            {summary.coveredPopulation > 0
              ? `${summary.revenuePerCoveredCapita.toLocaleString('fr-FR', {
                  style: 'currency',
                  currency: 'EUR',
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })} / hab. couvert`
              : 'Aucune population active'}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Répartition par type</CardTitle>
          <ShieldCheck className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {summary.founderEntities} / {summary.userEntities}
          </div>
          <p className="text-xs text-muted-foreground">
            Fondatrices / Utilisatrices
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
