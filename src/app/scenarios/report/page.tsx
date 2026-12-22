'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer, Star } from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  SCENARIO_STATUS_META,
  useScenarioStore,
} from '@/hooks/use-scenario-store';
import { useServiceStore } from '@/hooks/use-service-store';
import { useEntityStore } from '@/hooks/use-entity-store';
import { useTariffStore } from '@/hooks/use-tariff-store';
import { useCostStore } from '@/hooks/use-cost-store';
import { evaluateScenarioGoals } from '@/lib/goals';
import {
  ALL_SERVICES_LABEL,
  calculateAnnualCosts,
  calculateAnnualRevenue,
} from '@/lib/projections';

const formatEuro = (v: number) =>
  v.toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });

export default function ScenariosReportPage() {
  const { savedScenarios } = useScenarioStore();
  const { services } = useServiceStore();
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs } = useCostStore();

  const serviceNames = useMemo(() => services.map((s) => s.name), [services]);

  const ordered = useMemo(() => {
    const rank = { retenu: 0, a_etudier: 1, brouillon: 2, rejete: 3 };
    return [...savedScenarios].sort(
      (a, b) => rank[a.status] - rank[b.status] || b.rating - a.rating
    );
  }, [savedScenarios]);

  return (
    <div className="flex flex-col h-full">
      <div className="print:hidden">
        <Header
          title="Fiche de décision"
          actions={
            <>
              <Button asChild variant="outline" size="sm">
                <Link href="/scenarios">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Retour aux scénarios
                </Link>
              </Button>
              <Button size="sm" onClick={() => window.print()}>
                <Printer className="mr-2 h-4 w-4" />
                Imprimer / Exporter PDF
              </Button>
            </>
          }
        />
      </div>

      <main className="flex-1 space-y-6 p-4 md:p-8 pt-0 print:p-0">
        <div className="space-y-1 border-b pb-4">
          <h1 className="text-2xl font-bold">
            Vision Financière HSN — Synthèse des scénarios
          </h1>
          <p className="text-sm text-muted-foreground">
            Document généré le {new Date().toLocaleDateString('fr-FR')} · {ordered.length} scénario(s) évalué(s)
          </p>
        </div>

        {ordered.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aucun scénario enregistré. Créez des scénarios sur la page Scénarios pour générer la fiche de décision.
          </p>
        ) : (
          <div className="space-y-4">
            {ordered.map((item) => {
              const statusMeta = SCENARIO_STATUS_META[item.status];
              const endRev = calculateAnnualRevenue({
                year: item.endYear,
                startYear: item.startYear,
                services: serviceNames,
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
                services: serviceNames,
                entities,
                tariffs,
                costs,
              });

              return (
                <Card key={item.id} className="break-inside-avoid">
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <CardTitle className="text-lg">{item.name}</CardTitle>
                        <Badge className={statusMeta.className}>
                          {statusMeta.label}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1 text-sm font-medium">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                        <span>{item.rating}/5</span>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-md border p-3">
                      <div>
                        <p className="text-xs text-muted-foreground">Période</p>
                        <p className="font-semibold">
                          {item.startYear}–{item.endYear}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Recettes ({item.endYear})
                        </p>
                        <p className="font-semibold">{formatEuro(endRev)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Coûts ({item.endYear})
                        </p>
                        <p className="font-semibold">{formatEuro(endCost)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Résultat ({item.endYear})
                        </p>
                        <p className="font-semibold">
                          {formatEuro(endRev - endCost)}
                        </p>
                      </div>
                    </div>

                    {goalEval.totalCount > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Objectifs ({goalEval.achievedCount}/{goalEval.totalCount} atteint(s))
                        </p>
                        <ul className="space-y-1">
                          {goalEval.results.map((r) => (
                            <li
                              key={r.goal.id}
                              className="flex flex-wrap justify-between gap-2 text-xs border-b pb-1 last:border-b-0"
                            >
                              <span>{r.goal.label}</span>
                              <span className="font-medium">
                                {r.formattedActual} (cible {r.formattedTarget}) —{' '}
                                {r.status === 'atteint'
                                  ? 'Atteint'
                                  : r.status === 'proche'
                                  ? 'Proche'
                                  : 'Non atteint'}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {item.notes && (
                      <div className="space-y-0.5">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Notes &amp; justification
                        </p>
                        <p className="text-xs text-muted-foreground whitespace-pre-wrap">
                          {item.notes}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
