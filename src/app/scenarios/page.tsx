"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ReferenceLine,
} from "recharts";
import {
  ArrowUpRight,
  Copy,
  FileText,
  Layers,
  Lock,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Unlock,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChartContainer } from "@/components/ui/chart";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { ScenarioGoalsPanel } from "@/components/scenarios/scenario-goals-panel";
import { ScenarioMilestonesPanel } from "@/components/scenarios/scenario-milestones-panel";
import { ScenarioOverviewTab } from "@/components/scenarios/scenario-overview-tab";
import { ScenarioRating } from "@/components/scenarios/scenario-rating";
import { ScenarioVariancePanel } from "@/components/scenarios/scenario-variance-panel";
import { ScenarioWhatIfPanel } from "@/components/scenarios/scenario-what-if-panel";
import { useToast } from "@/hooks/use-toast";
import {
  SCENARIO_COLORS,
  SCENARIO_STATUS_META,
  buildScenarioTemplate,
  useScenarioStore,
  type SavedScenario,
  type ScenarioTemplateId,
} from "@/hooks/use-scenario-store";
import { useServiceStore } from "@/hooks/use-service-store";
import { useEntityStore } from "@/hooks/use-entity-store";
import { useTariffStore } from "@/hooks/use-tariff-store";
import { useCostStore } from "@/hooks/use-cost-store";
import { evaluateScenarioGoals } from "@/lib/goals";
import {
  ALL_SERVICES_LABEL,
  calculateAnnualCosts,
  calculateAnnualRevenue,
  getProjectionYears,
} from "@/lib/projections";

const OVERVIEW_TAB_ID = "__overview__";

const formatEuro = (value: number) =>
  value.toLocaleString("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });

export default function ScenariosPage() {
  const { toast } = useToast();
  const router = useRouter();
  const {
    scenario: activeScenario,
    startYear: activeStartYear,
    endYear: activeEndYear,
    savedScenarios,
    createSavedScenario,
    duplicateSavedScenario,
    updateSavedScenario,
    toggleScenarioLock,
    addGoalToScenario,
    deleteGoalFromScenario,
    loadScenario,
    deleteScenario,
  } = useScenarioStore();
  const { services: serviceDefinitions } = useServiceStore();
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs } = useCostStore();

  const [activeTab, setActiveTab] = useState<string>(OVERVIEW_TAB_ID);

  const serviceNames = useMemo(
    () => serviceDefinitions.map((s) => s.name),
    [serviceDefinitions]
  );

  const currentSaved: SavedScenario | undefined = useMemo(
    () => savedScenarios.find((s) => s.id === activeTab),
    [savedScenarios, activeTab]
  );

  const handleCreateFromActive = () => {
    const id = createSavedScenario({
      name: `Scénario ${savedScenarios.length + 1}`,
      color: SCENARIO_COLORS[savedScenarios.length % SCENARIO_COLORS.length],
      rating: 0,
      status: "brouillon",
      notes: "",
      tags: [],
      locked: false,
      goals: [],
      scenario: {
        ...activeScenario,
        adoptionRates: { ...activeScenario.adoptionRates },
      },
      startYear: activeStartYear,
      endYear: activeEndYear,
    });
    setActiveTab(id);
    toast({
      title: "Scénario créé",
      description: "Nouvel onglet créé depuis le scénario actif.",
    });
  };

  const handleCreateTemplate = (templateId: ScenarioTemplateId) => {
    const tpl = buildScenarioTemplate(
      templateId,
      serviceNames,
      activeStartYear,
      activeEndYear
    );
    const id = createSavedScenario(tpl);
    setActiveTab(id);
    toast({
      title: "Modèle ajouté",
      description: `« ${tpl.name} » est prêt dans un nouvel onglet.`,
    });
  };

  const handleDuplicate = (id: string) => {
    const copyId = duplicateSavedScenario(id);
    if (copyId) {
      setActiveTab(copyId);
      toast({
        title: "Scénario dupliqué",
        description: "La copie déverrouillée est ouverte dans un nouvel onglet.",
      });
    }
  };

  const handleDelete = (id: string) => {
    const target = savedScenarios.find((s) => s.id === id);
    deleteScenario(id);
    if (activeTab === id) {
      setActiveTab(OVERVIEW_TAB_ID);
    }
    toast({
      title: "Scénario supprimé",
      description: target ? `« ${target.name} » a été supprimé.` : "Supprimé.",
    });
  };

  const handleActivate = (id: string) => {
    const target = savedScenarios.find((s) => s.id === id);
    loadScenario(id);
    toast({
      title: "Activé sur le tableau de bord",
      description: target
        ? `« ${target.name} » est maintenant le scénario actif.`
        : "Scénario activé.",
    });
  };

  const handleOptimizeGoalsWithAi = (saved: SavedScenario) => {
    loadScenario(saved.id);
    const goalLines = saved.goals.map(
      (g) => `- ${g.label} (cible: ${g.targetValue}, année: ${g.year})`
    );
    const prefillText =
      goalLines.length > 0
        ? `Objectifs à atteindre pour « ${saved.name} » :\n${goalLines.join("\n")}`
        : `Optimiser le scénario « ${saved.name} » (${saved.startYear}–${saved.endYear}).`;
    try {
      window.sessionStorage.setItem("hsn-ai-prefill-goals", prefillText);
    } catch {
      // Ignore storage errors
    }
    router.push("/#ai-optimizer");
  };

  const miniChartData = useMemo(() => {
    if (!currentSaved) return [];
    const years = getProjectionYears(
      currentSaved.startYear,
      currentSaved.endYear
    );
    return years.map((year) => {
      const rev = calculateAnnualRevenue({
        year,
        startYear: currentSaved.startYear,
        services: serviceNames,
        entities,
        tariffs,
        scenario: currentSaved.scenario,
      }).totalRevenue;
      const cost = calculateAnnualCosts({
        year,
        startYear: currentSaved.startYear,
        costs,
        serviceFilter: ALL_SERVICES_LABEL,
        indexationRate: currentSaved.scenario.indexationRate,
      });
      return {
        year,
        resultat: Math.round(rev - cost),
      };
    });
  }, [currentSaved, serviceNames, entities, tariffs, costs]);

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Scénarios & Objectifs"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/scenarios/report">
                <FileText className="mr-2 h-4 w-4" />
                Fiche PDF
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  Nouveau scénario
                </Button>
              </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Créer un onglet</DropdownMenuLabel>
              <DropdownMenuItem onClick={handleCreateFromActive}>
                Depuis le scénario actif
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Depuis un modèle</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => handleCreateTemplate("prudent")}>
                Scénario prudent
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleCreateTemplate("equilibre")}
              >
                Scénario équilibre
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleCreateTemplate("ambitieux")}
              >
                Scénario ambitieux
              </DropdownMenuItem>
            </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      />

      <main className="flex-1 space-y-4 p-4 md:p-8 pt-0">
        {/* Cumulative browser-style tabs bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b">
          <button
            type="button"
            onClick={() => setActiveTab(OVERVIEW_TAB_ID)}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors border ${
              activeTab === OVERVIEW_TAB_ID
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card hover:bg-muted border-border"
            }`}
          >
            <Layers className="h-4 w-4" />
            Vue globale ({savedScenarios.length})
          </button>

          {savedScenarios.map((item) => {
            const isActive = activeTab === item.id;
            const goalStats = evaluateScenarioGoals(item.goals, {
              startYear: item.startYear,
              endYear: item.endYear,
              scenario: item.scenario,
              services: serviceNames,
              entities,
              tariffs,
              costs,
            });
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors border ${
                  isActive
                    ? "bg-background font-semibold border-primary shadow-sm"
                    : "bg-muted/40 hover:bg-muted border-border"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span>{item.name}</span>
                {item.locked && (
                  <Lock className="h-3 w-3 text-muted-foreground" />
                )}
                {item.rating > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {item.rating}
                  </span>
                )}
                {goalStats.totalCount > 0 && (
                  <Badge
                    variant="secondary"
                    className="h-4 px-1.5 text-[10px] font-normal"
                  >
                    {goalStats.achievedCount}/{goalStats.totalCount}
                  </Badge>
                )}
              </button>
            );
          })}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={handleCreateFromActive}
            title="Ajouter un onglet depuis le scénario actif"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        {/* Active Tab Content */}
        {!currentSaved ? (
          <div className="space-y-4">
            <ScenarioOverviewTab
              scenarios={savedScenarios}
              services={serviceNames}
              entities={entities}
              tariffs={tariffs}
              costs={costs}
              onOpenScenario={(id) => setActiveTab(id)}
              onActivateScenario={handleActivate}
            />
            <ScenarioVariancePanel
              scenarios={savedScenarios}
              services={serviceNames}
              entities={entities}
              tariffs={tariffs}
              costs={costs}
            />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Tab Toolbar */}
            <Card>
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <div className="flex items-center gap-1">
                    {SCENARIO_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        disabled={currentSaved.locked}
                        onClick={() =>
                          updateSavedScenario(currentSaved.id, { color })
                        }
                        className={`h-4 w-4 rounded-full transition-transform ${
                          currentSaved.color === color
                            ? "ring-2 ring-offset-2 ring-primary scale-110"
                            : "opacity-60 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: color }}
                        aria-label={`Couleur ${color}`}
                      />
                    ))}
                  </div>
                  <Input
                    value={currentSaved.name}
                    disabled={currentSaved.locked}
                    onChange={(e) =>
                      updateSavedScenario(currentSaved.id, {
                        name: e.target.value,
                      })
                    }
                    className="w-60 font-semibold"
                    aria-label="Nom du scénario"
                  />
                  <Badge
                    className={SCENARIO_STATUS_META[currentSaved.status].className}
                  >
                    {SCENARIO_STATUS_META[currentSaved.status].label}
                  </Badge>
                  {currentSaved.locked && (
                    <Badge variant="outline" className="gap-1">
                      <Lock className="h-3 w-3" />
                      Figé
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => toggleScenarioLock(currentSaved.id)}
                  >
                    {currentSaved.locked ? (
                      <>
                        <Unlock className="mr-1.5 h-4 w-4" />
                        Déverrouiller
                      </>
                    ) : (
                      <>
                        <Lock className="mr-1.5 h-4 w-4" />
                        Figer
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleDuplicate(currentSaved.id)}
                  >
                    <Copy className="mr-1.5 h-4 w-4" />
                    Dupliquer
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleOptimizeGoalsWithAi(currentSaved)}
                  >
                    <Sparkles className="mr-1.5 h-4 w-4 text-primary" />
                    Objectifs → IA
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleActivate(currentSaved.id)}
                  >
                    <ArrowUpRight className="mr-1.5 h-4 w-4" />
                    Activer sur le tableau de bord
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive"
                    onClick={() => handleDelete(currentSaved.id)}
                    title="Supprimer ce scénario"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Two-column workspace */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {/* Left: Parameters & live trajectory */}
              <div className="space-y-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                      Paramètres du scénario
                    </CardTitle>
                    <CardDescription>
                      {currentSaved.locked
                        ? "Ce scénario est figé. Déverrouillez-le ou dupliquez-le pour modifier ses paramètres."
                        : "Modifiez les hypothèses : les objectifs et le graphique se mettent à jour instantanément."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Année de début</Label>
                        <Input
                          type="number"
                          disabled={currentSaved.locked}
                          value={currentSaved.startYear}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            if (!isNaN(val) && val < currentSaved.endYear) {
                              updateSavedScenario(currentSaved.id, {
                                startYear: val,
                              });
                            }
                          }}
                          min={2020}
                          max={currentSaved.endYear - 1}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Année de fin</Label>
                        <Input
                          type="number"
                          disabled={currentSaved.locked}
                          value={currentSaved.endYear}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            if (!isNaN(val) && val > currentSaved.startYear) {
                              updateSavedScenario(currentSaved.id, {
                                endYear: val,
                              });
                            }
                          }}
                          min={currentSaved.startYear + 1}
                          max={2050}
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="grid gap-1.5">
                        <div className="flex justify-between text-sm">
                          <Label>Augmentation des tarifs</Label>
                          <span className="font-medium">
                            {currentSaved.scenario.priceIncrease}%/an
                          </span>
                        </div>
                        <Slider
                          disabled={currentSaved.locked}
                          value={[currentSaved.scenario.priceIncrease]}
                          max={25}
                          step={1}
                          onValueChange={([val]) =>
                            updateSavedScenario(currentSaved.id, {
                              scenario: { priceIncrease: val },
                            })
                          }
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <div className="flex justify-between text-sm">
                          <Label>Taux d&apos;indexation des coûts</Label>
                          <span className="font-medium">
                            {currentSaved.scenario.indexationRate}%/an
                          </span>
                        </div>
                        <Slider
                          disabled={currentSaved.locked}
                          value={[currentSaved.scenario.indexationRate]}
                          max={20}
                          step={1}
                          onValueChange={([val]) =>
                            updateSavedScenario(currentSaved.id, {
                              scenario: { indexationRate: val },
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-3 pt-2 border-t">
                      <p className="text-xs font-medium text-muted-foreground">
                        Taux d&apos;adoption par service
                      </p>
                      {serviceDefinitions.map((service) => (
                        <div key={service.name} className="grid gap-1.5">
                          <div className="flex justify-between text-sm">
                            <Label style={{ color: service.color }}>
                              {service.name}
                            </Label>
                            <span className="font-medium">
                              {currentSaved.scenario.adoptionRates[
                                service.name
                              ] ?? 0}
                              %
                            </span>
                          </div>
                          <Slider
                            disabled={currentSaved.locked}
                            value={[
                              currentSaved.scenario.adoptionRates[
                                service.name
                              ] ?? 0,
                            ]}
                            max={100}
                            step={1}
                            onValueChange={([val]) =>
                              updateSavedScenario(currentSaved.id, {
                                scenario: {
                                  adoptionRates: { [service.name]: val },
                                },
                              })
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      Trajectoire du résultat net
                    </CardTitle>
                    <CardDescription>
                      {currentSaved.startYear}–{currentSaved.endYear}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ChartContainer config={{}} className="h-[240px] w-full">
                      <AreaChart
                        data={miniChartData}
                        margin={{ top: 5, right: 16, left: 0, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="year" />
                        <YAxis
                          tickFormatter={(v) => `€${(v / 1000).toFixed(0)}k`}
                        />
                        <RechartsTooltip
                          formatter={(value: number) => [
                            formatEuro(value),
                            "Résultat net",
                          ]}
                        />
                        <ReferenceLine y={0} stroke="#666" strokeDasharray="3 3" />
                        <Area
                          type="monotone"
                          dataKey="resultat"
                          stroke={currentSaved.color}
                          fill={currentSaved.color}
                          fillOpacity={0.18}
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ChartContainer>
                  </CardContent>
                </Card>

                <ScenarioMilestonesPanel
                  savedScenario={currentSaved}
                  services={serviceDefinitions}
                  onUpdateMilestones={(adoptionMilestones) =>
                    updateSavedScenario(currentSaved.id, {
                      scenario: { adoptionMilestones },
                    })
                  }
                />
              </div>

              {/* Right: Linked goals & Rating/Notes */}
              <div className="space-y-4">
                <ScenarioGoalsPanel
                  savedScenario={currentSaved}
                  services={serviceNames}
                  entities={entities}
                  tariffs={tariffs}
                  costs={costs}
                  onAddGoal={(goal) =>
                    addGoalToScenario(currentSaved.id, goal)
                  }
                  onDeleteGoal={(goalId) =>
                    deleteGoalFromScenario(currentSaved.id, goalId)
                  }
                />

                <ScenarioRating
                  scenario={currentSaved}
                  onUpdate={(patch) =>
                    updateSavedScenario(currentSaved.id, patch)
                  }
                />

                <ScenarioWhatIfPanel
                  savedScenario={currentSaved}
                  services={serviceNames}
                  entities={entities}
                  tariffs={tariffs}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
