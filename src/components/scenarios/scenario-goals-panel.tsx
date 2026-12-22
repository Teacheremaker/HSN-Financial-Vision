'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Plus,
  Target,
  Trash2,
  AlertCircle,
} from 'lucide-react';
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
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type {
  SavedScenario,
  ScenarioGoal,
  ScenarioGoalType,
} from '@/hooks/use-scenario-store';
import {
  GOAL_TYPE_META,
  evaluateScenarioGoals,
  type GoalEvaluationStatus,
} from '@/lib/goals';
import { ALL_SERVICES_LABEL, getProjectionYears } from '@/lib/projections';
import type { Entity, OperationalCost, Tariff } from '@/types';

type ScenarioGoalsPanelProps = {
  savedScenario: SavedScenario;
  services: string[];
  entities: Entity[];
  tariffs: Tariff[];
  costs: OperationalCost[];
  onAddGoal: (goal: Omit<ScenarioGoal, 'id'>) => void;
  onDeleteGoal: (goalId: string) => void;
};

const STATUS_BADGE: Record<
  GoalEvaluationStatus,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  atteint: {
    label: 'Atteint',
    className: 'bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-200',
    Icon: CheckCircle2,
  },
  proche: {
    label: 'Proche',
    className: 'bg-amber-100 text-amber-800 hover:bg-amber-100 dark:bg-amber-900 dark:text-amber-200',
    Icon: Clock,
  },
  non_atteint: {
    label: 'Non atteint',
    className: 'bg-red-100 text-red-800 hover:bg-red-100 dark:bg-red-900 dark:text-red-200',
    Icon: AlertCircle,
  },
};

export function ScenarioGoalsPanel({
  savedScenario,
  services,
  entities,
  tariffs,
  costs,
  onAddGoal,
  onDeleteGoal,
}: ScenarioGoalsPanelProps) {
  const [goalType, setGoalType] = useState<ScenarioGoalType>('net_result');
  const [goalTarget, setGoalTarget] = useState<string>('0');
  const [goalYear, setGoalYear] = useState<number>(savedScenario.endYear);
  const [goalService, setGoalService] = useState<string>(ALL_SERVICES_LABEL);
  const [goalLabel, setGoalLabel] = useState<string>('');

  const years = useMemo(
    () => getProjectionYears(savedScenario.startYear, savedScenario.endYear),
    [savedScenario.startYear, savedScenario.endYear]
  );

  const evaluation = useMemo(
    () =>
      evaluateScenarioGoals(savedScenario.goals, {
        startYear: savedScenario.startYear,
        endYear: savedScenario.endYear,
        scenario: savedScenario.scenario,
        services,
        entities,
        tariffs,
        costs,
      }),
    [savedScenario, services, entities, tariffs, costs]
  );

  const handleAdd = () => {
    const parsedTarget = Number(goalTarget.replace(',', '.'));
    if (Number.isNaN(parsedTarget)) return;

    const meta = GOAL_TYPE_META[goalType];
    const scopeText =
      goalService === ALL_SERVICES_LABEL ? 'global' : goalService;
    const autoLabel =
      goalLabel.trim() ||
      (goalType === 'break_even_year'
        ? `Point mort (${scopeText}) ≤ ${parsedTarget}`
        : `${meta.label} ${parsedTarget} (${scopeText}, ${goalYear})`);

    onAddGoal({
      label: autoLabel,
      type: goalType,
      targetValue: parsedTarget,
      year: goalYear,
      service: goalService === ALL_SERVICES_LABEL ? undefined : goalService,
    });
    setGoalLabel('');
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            <CardTitle className="text-base">Objectifs liés</CardTitle>
          </div>
          {evaluation.totalCount > 0 && (
            <Badge
              className={
                evaluation.achievedCount === evaluation.totalCount
                  ? 'bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-200'
                  : ''
              }
              variant={
                evaluation.achievedCount === evaluation.totalCount
                  ? 'default'
                  : 'secondary'
              }
            >
              {evaluation.achievedCount}/{evaluation.totalCount} atteint(s)
            </Badge>
          )}
        </div>
        <CardDescription>
          Définissez des cibles chiffrées : leur statut et leur progression sont recalculés automatiquement.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {evaluation.results.length === 0 ? (
          <p className="text-xs text-muted-foreground rounded-md border border-dashed p-3">
            Aucun objectif défini pour ce scénario. Ajoutez une cible ci-dessous.
          </p>
        ) : (
          <div className="space-y-3">
            {evaluation.results.map((res) => {
              const badge = STATUS_BADGE[res.status];
              return (
                <div
                  key={res.goal.id}
                  className="rounded-md border p-3 space-y-2 bg-card"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-medium leading-snug">
                        {res.goal.label}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Actuel : <span className="font-medium text-foreground">{res.formattedActual}</span>
                        {' · '}Cible : {res.formattedTarget}
                        {' · '}Écart : {res.formattedDelta}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge className={`gap-1 ${badge.className}`}>
                        <badge.Icon className="h-3 w-3" />
                        {badge.label}
                      </Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-destructive"
                        onClick={() => onDeleteGoal(res.goal.id)}
                        title="Supprimer cet objectif"
                        disabled={savedScenario.locked}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <Progress value={res.progressPercent} className="h-2" />
                </div>
              );
            })}
          </div>
        )}

        {!savedScenario.locked && (
          <div className="rounded-md border bg-muted/30 p-3 space-y-3">
            <p className="text-xs font-medium text-muted-foreground">
              Ajouter un objectif
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Type</Label>
                <Select
                  value={goalType}
                  onValueChange={(val) => {
                    const nextType = val as ScenarioGoalType;
                    setGoalType(nextType);
                    if (nextType === 'break_even_year') {
                      setGoalTarget(String(savedScenario.endYear));
                    } else if (nextType === 'adoption_rate') {
                      setGoalTarget('30');
                    } else if (nextType === 'cost_per_capita') {
                      setGoalTarget('1.5');
                    } else {
                      setGoalTarget('0');
                    }
                  }}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(GOAL_TYPE_META) as ScenarioGoalType[]).map(
                      (key) => (
                        <SelectItem key={key} value={key}>
                          {GOAL_TYPE_META[key].label}
                        </SelectItem>
                      )
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Périmètre</Label>
                <Select value={goalService} onValueChange={setGoalService}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_SERVICES_LABEL}>
                      {ALL_SERVICES_LABEL}
                    </SelectItem>
                    {services.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">
                  Cible ({GOAL_TYPE_META[goalType].unit === 'eur'
                    ? '€'
                    : GOAL_TYPE_META[goalType].unit === 'percent'
                    ? '%'
                    : GOAL_TYPE_META[goalType].unit === 'eur_hab'
                    ? '€/hab'
                    : 'année'})
                </Label>
                <Input
                  type="number"
                  step={goalType === 'cost_per_capita' ? '0.1' : '1'}
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>

              {goalType !== 'break_even_year' && (
                <div className="space-y-1">
                  <Label className="text-xs">Année cible</Label>
                  <Select
                    value={String(goalYear)}
                    onValueChange={(val) => setGoalYear(Number(val))}
                  >
                    <SelectTrigger className="h-8 text-xs">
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
              )}
            </div>

            <div className="flex gap-2">
              <Input
                value={goalLabel}
                onChange={(e) => setGoalLabel(e.target.value)}
                placeholder="Libellé personnalisé (optionnel)"
                className="h-8 text-xs"
              />
              <Button type="button" size="sm" onClick={handleAdd} className="h-8 shrink-0">
                <Plus className="mr-1 h-3.5 w-3.5" />
                Ajouter
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
