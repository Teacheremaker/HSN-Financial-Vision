"use client";

import { useMemo, useState, useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  useScenarioStore,
  initialScenarioState,
  type Scenario,
} from "@/hooks/use-scenario-store";
import { useServiceStore } from "@/hooks/use-service-store";
import { Input } from "@/components/ui/input";
import {
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  ChevronLeft,
  ChevronRight,
  Save,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useEntityStore } from "@/hooks/use-entity-store";
import { useTariffStore } from "@/hooks/use-tariff-store";
import { useCostStore } from "@/hooks/use-cost-store";
import { useChartFilterStore } from "@/hooks/use-chart-filter-store";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ALL_SERVICES_LABEL,
  calculateAnnualCosts,
  calculateAnnualRevenue,
} from "@/lib/projections";

const ParameterSlider = ({
  label,
  value,
  onValueChange,
  valueSuffix = "%",
  color,
}: {
  label: string;
  value: number;
  onValueChange: (value: number) => void;
  valueSuffix?: string;
  color?: string;
}) => {
  return (
    <div className="grid gap-2">
      <div className="flex justify-between items-center">
        <Label style={color ? { color } : {}}>{label}</Label>
        <span className="text-sm font-medium">
          {value}
          {valueSuffix}
        </span>
      </div>
      <Slider
        value={[value]}
        onValueChange={(vals) => onValueChange(vals[0])}
        max={100}
        step={1}
        style={
          color ? ({ "--slider-track-background": color } as React.CSSProperties) : {}
        }
      />
    </div>
  );
};

const RoiCard = () => {
  const { scenario, startYear, endYear } = useScenarioStore();
  const { selectedService } = useChartFilterStore();
  const { services: serviceDefinitions } = useServiceStore();
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs } = useCostStore();
  const [roiYear, setRoiYear] = useState(endYear);

  const serviceNames = useMemo(
    () => serviceDefinitions.map((s) => s.name),
    [serviceDefinitions]
  );

  useEffect(() => {
    if (roiYear < startYear || roiYear > endYear) {
      setRoiYear(endYear);
    }
  }, [roiYear, startYear, endYear]);

  const roiData = useMemo(() => {
    const servicesToCalculate =
      selectedService === ALL_SERVICES_LABEL
        ? serviceNames
        : serviceNames.includes(selectedService)
        ? [selectedService]
        : [];

    const compute = (s: Scenario) => {
      const revenue = calculateAnnualRevenue({
        year: roiYear,
        startYear,
        services: servicesToCalculate,
        entities,
        tariffs,
        scenario: s,
      }).totalRevenue;

      const cost = calculateAnnualCosts({
        year: roiYear,
        startYear,
        costs,
        serviceFilter: selectedService,
        indexationRate: s.indexationRate,
      });

      return { revenue, cost };
    };

    const current = compute(scenario);
    const initial = compute(initialScenarioState);

    const newRoi =
      current.cost > 0
        ? ((current.revenue - current.cost) / current.cost) * 100
        : current.revenue > 0
        ? Infinity
        : 0;
    const baseRoiValue =
      initial.cost > 0
        ? ((initial.revenue - initial.cost) / initial.cost) * 100
        : initial.revenue > 0
        ? Infinity
        : 0;

    const roiChange = newRoi - baseRoiValue;
    const formatChange = (val: number) => {
      if (!isFinite(val)) return "N/A";
      return `${val >= 0 ? "+" : ""}${val.toFixed(1)} pts`;
    };

    const isGoodChange = newRoi >= baseRoiValue;
    const ChangeIcon = isGoodChange ? ArrowUpRight : ArrowDownRight;
    const changeColor = isGoodChange
      ? "text-green-600 dark:text-green-500"
      : "text-red-600 dark:text-red-500";
    const serviceName =
      selectedService === ALL_SERVICES_LABEL ? "" : ` ${selectedService}`;
    const roiIsPositive = isFinite(newRoi) && newRoi >= 0;
    const valueColor = roiIsPositive
      ? "text-green-600 dark:text-green-500"
      : "text-orange-500 dark:text-orange-400";

    return {
      value: isFinite(newRoi) ? `${newRoi.toFixed(1)}%` : "∞",
      valueColor,
      change: formatChange(roiChange),
      changeColor,
      ChangeIcon,
      serviceName,
    };
  }, [scenario, costs, entities, tariffs, startYear, selectedService, roiYear, serviceNames]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium w-full">
          <div className="flex w-full items-center justify-between">
            <span>
              ROI projeté{roiData.serviceName} ({roiYear})
            </span>
            <div className="-mr-2 flex items-center">
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 rounded-full"
                onClick={(e) => {
                  e.stopPropagation();
                  setRoiYear((y) => Math.max(startYear, y - 1));
                }}
                disabled={roiYear <= startYear}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 rounded-full"
                onClick={(e) => {
                  e.stopPropagation();
                  setRoiYear((y) => Math.min(endYear, y + 1));
                }}
                disabled={roiYear >= endYear}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardTitle>
        <TrendingUp className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className={`text-2xl font-bold ${roiData.valueColor}`}>
          {roiData.value}
        </div>
        <p className={`text-xs ${roiData.changeColor} flex items-center`}>
          <roiData.ChangeIcon className="h-3 w-3 mr-1" />
          {roiData.change} depuis le scénario initial
        </p>
      </CardContent>
    </Card>
  );
};

export function ScenarioControls() {
  const {
    scenario,
    updateScenarioValue,
    updateAdoptionRate,
    startYear,
    setStartYear,
    endYear,
    setEndYear,
    autoSave,
    setAutoSave,
    savedScenarios,
    saveScenario,
    loadScenario,
    deleteScenario,
    resetScenario,
  } = useScenarioStore();
  const { services } = useServiceStore();
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs } = useCostStore();
  const { toast } = useToast();
  const [scenarioName, setScenarioName] = useState("");

  const serviceNames = useMemo(() => services.map((s) => s.name), [services]);

  const handleSaveScenario = () => {
    const trimmed = scenarioName.trim();
    if (!trimmed) {
      toast({
        variant: "destructive",
        title: "Nom requis",
        description: "Veuillez saisir un nom pour enregistrer ce scénario.",
      });
      return;
    }
    saveScenario(trimmed);
    setScenarioName("");
    toast({
      title: "Scénario enregistré",
      description: `Le scénario "${trimmed}" a été sauvegardé localement.`,
    });
  };

  const formatMoney = (value: number) =>
    value.toLocaleString("fr-FR", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle>Constructeur de scénarios</CardTitle>
            <CardDescription>
              Ajustez les paramètres pour modéliser différents avenirs financiers.
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="icon"
            title="Réinitialiser le scénario"
            onClick={() => {
              resetScenario();
              toast({
                title: "Scénario réinitialisé",
                description: "Les paramètres par défaut ont été restaurés.",
              });
            }}
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <Accordion
          type="multiple"
          defaultValue={["adoption", "general"]}
          className="w-full"
        >
          <AccordionItem value="adoption">
            <AccordionTrigger className="py-3 text-sm font-medium">
              Taux d&apos;adoption par service
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-4 pt-1">
                {services.map((service) => (
                  <ParameterSlider
                    key={service.name}
                    label={service.name}
                    value={scenario.adoptionRates[service.name] ?? 0}
                    onValueChange={(value) =>
                      updateAdoptionRate(service.name, value)
                    }
                    color={service.color}
                  />
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="general">
            <AccordionTrigger className="py-3 text-sm font-medium">
              Paramètres et période
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-4 pt-1">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">
                    Période de projection
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      id="start-year"
                      type="number"
                      value={startYear}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!isNaN(val)) setStartYear(val);
                      }}
                      min="2020"
                      max={endYear - 1}
                    />
                    <Input
                      id="end-year"
                      type="number"
                      value={endYear}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!isNaN(val)) setEndYear(val);
                      }}
                      min={startYear + 1}
                      max="2050"
                    />
                  </div>
                </div>
                <ParameterSlider
                  label="Augmentation des tarifs"
                  value={scenario.priceIncrease}
                  onValueChange={(value) =>
                    updateScenarioValue("priceIncrease", value)
                  }
                />
                <ParameterSlider
                  label="Taux d'indexation"
                  value={scenario.indexationRate}
                  onValueChange={(value) =>
                    updateScenarioValue("indexationRate", value)
                  }
                />
              </div>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="sensitivity">
            <AccordionTrigger className="py-3 text-sm font-medium">
              Analyse de sensibilité
            </AccordionTrigger>
            <AccordionContent>
              <div className="pt-1">
                <RoiCard />
              </div>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="saved" className="border-b-0">
            <AccordionTrigger className="py-3 text-sm font-medium">
              Scénarios enregistrés ({savedScenarios.length})
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-3 pt-1">
                <div className="flex gap-2">
                  <Input
                    placeholder="Ex: Scénario ambitieux 2030"
                    value={scenarioName}
                    onChange={(e) => setScenarioName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSaveScenario();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSaveScenario}
                    className="shrink-0"
                  >
                    <Save className="mr-1 h-4 w-4" />
                    Sauver
                  </Button>
                </div>

                {savedScenarios.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Aucun scénario enregistré pour le moment.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {savedScenarios.map((saved) => {
                      const revEnd = calculateAnnualRevenue({
                        year: saved.endYear,
                        startYear: saved.startYear,
                        services: serviceNames,
                        entities,
                        tariffs,
                        scenario: saved.scenario,
                      }).totalRevenue;
                      const costEnd = calculateAnnualCosts({
                        year: saved.endYear,
                        startYear: saved.startYear,
                        costs,
                        serviceFilter: ALL_SERVICES_LABEL,
                        indexationRate: saved.scenario.indexationRate,
                      });
                      return (
                        <div
                          key={saved.id}
                          className="rounded-md border p-2.5 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium truncate">
                              {saved.name}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-6 px-2 text-xs"
                                onClick={() => {
                                  loadScenario(saved.id);
                                  toast({
                                    title: "Scénario chargé",
                                    description: `"${saved.name}" est maintenant actif.`,
                                  });
                                }}
                              >
                                Charger
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-destructive"
                                onClick={() => deleteScenario(saved.id)}
                                title="Supprimer ce scénario"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-muted-foreground">
                            <span>
                              {saved.startYear}–{saved.endYear}
                            </span>
                            <span>
                              Tarifs +{saved.scenario.priceIncrease}%
                            </span>
                            <span>
                              Index. +{saved.scenario.indexationRate}%
                            </span>
                          </div>
                          <div className="flex justify-between text-muted-foreground pt-0.5 border-t">
                            <span>Rec. {saved.endYear} : {formatMoney(revEnd)}</span>
                            <span>Coûts : {formatMoney(costEnd)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        <div className="flex items-center justify-between px-1 pt-4 border-t mt-2">
          <div className="flex items-center space-x-2">
            <Switch
              id="autosave-scenario"
              checked={autoSave}
              onCheckedChange={setAutoSave}
            />
            <Label htmlFor="autosave-scenario" className="font-normal">
              Sauvegarde auto. (localStorage)
            </Label>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
