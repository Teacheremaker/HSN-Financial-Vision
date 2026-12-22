'use client';

import { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useEntityStore } from '@/hooks/use-entity-store';
import { useTariffStore } from '@/hooks/use-tariff-store';
import { useCostStore } from '@/hooks/use-cost-store';
import { useServiceStore } from '@/hooks/use-service-store';
import { runDataAudit, type AuditSeverity } from '@/lib/data-audit';

const SEVERITY_META: Record<
  AuditSeverity,
  { Icon: typeof Info; className: string; badge: string }
> = {
  error: {
    Icon: ShieldAlert,
    className: 'text-red-600 dark:text-red-400',
    badge: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  },
  warning: {
    Icon: AlertTriangle,
    className: 'text-amber-600 dark:text-amber-400',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
  },
  info: {
    Icon: Info,
    className: 'text-blue-600 dark:text-blue-400',
    badge: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  },
};

export function DataAuditCard() {
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs } = useCostStore();
  const { services } = useServiceStore();

  const issues = useMemo(
    () => runDataAudit({ entities, tariffs, costs, services }),
    [entities, tariffs, costs, services]
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Audit qualité des données</CardTitle>
          {issues.length === 0 ? (
            <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-200 gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Aucune anomalie
            </Badge>
          ) : (
            <Badge variant="secondary">{issues.length} point(s) à vérifier</Badge>
          )}
        </div>
        <CardDescription>
          Détection automatique des adhésions à 0 €, doublons, services incomplets et amortissements à corriger.
        </CardDescription>
      </CardHeader>
      {issues.length > 0 && (
        <CardContent className="space-y-2">
          {issues.map((issue) => {
            const meta = SEVERITY_META[issue.severity];
            return (
              <div
                key={issue.id}
                className="flex items-start gap-3 rounded-md border p-2.5 text-sm"
              >
                <meta.Icon className={`h-4 w-4 mt-0.5 shrink-0 ${meta.className}`} />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{issue.title}</span>
                    <Badge className={`text-[10px] h-4 px-1.5 ${meta.badge}`}>
                      {issue.category}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {issue.description}
                  </p>
                </div>
              </div>
            );
          })}
        </CardContent>
      )}
    </Card>
  );
}
