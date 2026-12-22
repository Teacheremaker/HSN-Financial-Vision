"use client";

import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Sparkles,
  Loader2,
  Settings2,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Play,
  Trash2,
  Cpu,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useScenarioStore } from "@/hooks/use-scenario-store";
import { useServiceStore } from "@/hooks/use-service-store";
import { useEntityStore } from "@/hooks/use-entity-store";
import { useTariffStore } from "@/hooks/use-tariff-store";
import { useCostStore } from "@/hooks/use-cost-store";
import {
  useAiSettingsStore,
  type KeyStorageMode,
} from "@/hooks/use-ai-settings-store";
import {
  AI_PROVIDER_PRESETS,
  runLocalOptimizationHeuristic,
  type AiOptimizationSuggestion,
  type AiProviderId,
} from "@/lib/ai-providers";
import {
  ALL_SERVICES_LABEL,
  calculateAnnualCosts,
  calculateAnnualRevenue,
} from "@/lib/projections";

const formSchema = z.object({
  kpi: z.string().min(3, "Le KPI doit contenir au moins 3 caractères."),
  levers: z
    .string()
    .min(3, "Les leviers doivent contenir au moins 3 caractères."),
  constraints: z.string().optional(),
  historicalData: z.string().optional(),
});

type ConnectionTestState =
  | { status: "idle" }
  | { status: "testing" }
  | { status: "ok"; latencyMs: number; model: string }
  | { status: "error"; message: string };

const OPENAI_COMPATIBLE_QUICK_URLS = [
  { label: "OpenAI", url: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  {
    label: "Groq (gratuit)",
    url: "https://api.groq.com/openai/v1",
    model: "llama-3.3-70b-versatile",
  },
  {
    label: "Mistral",
    url: "https://api.mistral.ai/v1",
    model: "mistral-small-latest",
  },
  {
    label: "DeepSeek",
    url: "https://api.deepseek.com/v1",
    model: "deepseek-chat",
  },
  {
    label: "Ollama (local)",
    url: "http://localhost:11434/v1",
    model: "llama3.2",
  },
];

export function AiOptimizer() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [includeLiveContext, setIncludeLiveContext] = useState(true);
  const [testState, setTestState] = useState<ConnectionTestState>({
    status: "idle",
  });
  const [result, setResult] = useState<AiOptimizationSuggestion | null>(null);

  const {
    provider,
    model,
    baseUrl,
    apiKey,
    storageMode,
    hydrate,
    setProvider,
    setModel,
    setBaseUrl,
    setApiKey,
    setStorageMode,
    clearApiKey,
  } = useAiSettingsStore();

  const {
    scenario,
    startYear,
    endYear,
    updateScenarioValue,
    updateAdoptionRate,
  } = useScenarioStore();
  const { services } = useServiceStore();
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs } = useCostStore();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const serviceNames = useMemo(() => services.map((s) => s.name), [services]);
  const preset = AI_PROVIDER_PRESETS[provider];

  const { liveContextSummary, netResultEndYear } = useMemo(() => {
    const activeEntities = entities.filter((e) => e.statut === "Actif").length;
    const inactiveEntities = entities.length - activeEntities;

    const revStart = calculateAnnualRevenue({
      year: startYear,
      startYear,
      services: serviceNames,
      entities,
      tariffs,
      scenario,
    }).totalRevenue;
    const revEnd = calculateAnnualRevenue({
      year: endYear,
      startYear,
      services: serviceNames,
      entities,
      tariffs,
      scenario,
    }).totalRevenue;
    const costStart = calculateAnnualCosts({
      year: startYear,
      startYear,
      costs,
      serviceFilter: ALL_SERVICES_LABEL,
      indexationRate: scenario.indexationRate,
    });
    const costEnd = calculateAnnualCosts({
      year: endYear,
      startYear,
      costs,
      serviceFilter: ALL_SERVICES_LABEL,
      indexationRate: scenario.indexationRate,
    });

    const adoptionSummary = serviceNames
      .map((name) => `${name}: ${scenario.adoptionRates[name] ?? 0}%`)
      .join(", ");

    const summary = [
      `Période: ${startYear}-${endYear}`,
      `Entités: ${entities.length} (${activeEntities} actives, ${inactiveEntities} inactives)`,
      `Services: ${serviceNames.join(", ")}`,
      `Taux d'adoption actuels: ${adoptionSummary}`,
      `Augmentation tarifaire annuelle: ${scenario.priceIncrease}%, Indexation coûts: ${scenario.indexationRate}%`,
      `Revenus projetés ${startYear}: ${Math.round(revStart)} € | ${endYear}: ${Math.round(revEnd)} €`,
      `Coûts opérationnels ${startYear}: ${Math.round(costStart)} € | ${endYear}: ${Math.round(costEnd)} €`,
      `Résultat projeté ${startYear}: ${Math.round(revStart - costStart)} € | ${endYear}: ${Math.round(revEnd - costEnd)} €`,
    ].join("\n");

    return {
      liveContextSummary: summary,
      netResultEndYear: revEnd - costEnd,
    };
  }, [scenario, startYear, endYear, serviceNames, entities, tariffs, costs]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      kpi: "Résultat net",
      levers: "Tarification, taux d'adoption par service, indexation des coûts",
      constraints: "",
      historicalData: "",
    },
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const prefill = window.sessionStorage.getItem("hsn-ai-prefill-goals");
      if (prefill) {
        form.setValue("constraints", prefill);
        window.sessionStorage.removeItem("hsn-ai-prefill-goals");
      }
    } catch {
      // Ignore storage read errors
    }
  }, [form]);

  const handleTestConnection = async () => {
    setTestState({ status: "testing" });
    try {
      const res = await fetch("/api/ai/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connection: { provider, model, baseUrl, apiKey },
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setTestState({
          status: "ok",
          latencyMs: json.latencyMs,
          model: json.model,
        });
        toast({
          title: "Connexion IA réussie",
          description: `${preset.label} · ${json.model} (${json.latencyMs} ms)`,
        });
      } else {
        setTestState({
          status: "error",
          message: json.error ?? "Connexion refusée.",
        });
        toast({
          variant: "destructive",
          title: "Échec du test IA",
          description: json.error ?? "Connexion refusée.",
        });
      }
    } catch {
      const message = "Impossible de joindre l'API locale /api/ai/test.";
      setTestState({ status: "error", message });
      toast({
        variant: "destructive",
        title: "Erreur réseau",
        description: message,
      });
    }
  };

  const handleLocalSimulation = () => {
    const kpi = form.getValues("kpi") || "Résultat net";
    const suggestion = runLocalOptimizationHeuristic({
      kpi,
      serviceNames,
      currentScenario: scenario,
      netResultEndYear,
    });
    setResult(suggestion);
    toast({
      title: "Simulation locale prête",
      description:
        "Aucune clé API utilisée. Vous pouvez appliquer ce scénario en un clic.",
    });
  };

  const handleApplyScenario = () => {
    if (!result) return;
    updateScenarioValue("priceIncrease", result.priceIncrease);
    updateScenarioValue("indexationRate", result.indexationRate);
    Object.entries(result.adoptionRates).forEach(([service, rate]) => {
      updateAdoptionRate(service, rate);
    });
    toast({
      title: "Scénario appliqué",
      description:
        "Les curseurs du Constructeur de scénarios ont été mis à jour avec la recommandation.",
    });
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true);
    setResult(null);

    try {
      const res = await fetch("/api/ai/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connection: { provider, model, baseUrl, apiKey },
          kpi: values.kpi,
          levers: values.levers,
          constraints: values.constraints,
          historicalData: includeLiveContext
            ? [liveContextSummary, values.historicalData?.trim()]
                .filter(Boolean)
                .join("\n\nNotes additionnelles:\n")
            : values.historicalData,
          serviceNames,
          currentScenario: scenario,
        }),
      });
      const response = await res.json();

      if (res.ok && response.success && response.data) {
        setResult(response.data);
        toast({
          title: "Optimisation terminée",
          description: `${preset.label} · ${model} a généré un scénario structuré.`,
        });
      } else {
        toast({
          variant: "destructive",
          title: "Échec de l'optimisation",
          description: response.error ?? "Erreur inattendue du fournisseur IA.",
        });
      }
    } catch {
      toast({
        variant: "destructive",
        title: "Erreur réseau",
        description: "Impossible de joindre la route /api/ai/optimize.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="text-primary h-5 w-5" />
                  <span>Optimisation par l&apos;IA</span>
                </CardTitle>
                <CardDescription>
                  Connectez votre propre clé API (gratuite ou payante) ou testez
                  la simulation locale hors ligne, puis appliquez la
                  recommandation en un clic.
                </CardDescription>
              </div>
              <Badge variant="outline" className="gap-1.5 font-normal">
                <Cpu className="h-3.5 w-3.5" />
                {preset.label}
                {model.trim() ? ` · ${model}` : ""}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <Collapsible
              open={isSettingsOpen}
              onOpenChange={setIsSettingsOpen}
              className="rounded-lg border bg-muted/30"
            >
              <div className="flex items-center justify-between px-4 py-2.5">
                <CollapsibleTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="-ml-2 gap-2 font-medium"
                  >
                    <Settings2 className="h-4 w-4" />
                    Connexion IA ({preset.label})
                  </Button>
                </CollapsibleTrigger>
                <div className="flex items-center gap-2">
                  {testState.status === "ok" && (
                    <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-200 gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      OK ({testState.latencyMs} ms)
                    </Badge>
                  )}
                  {testState.status === "error" && (
                    <Badge variant="destructive" className="gap-1">
                      <XCircle className="h-3 w-3" />
                      Erreur
                    </Badge>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleTestConnection}
                    disabled={testState.status === "testing"}
                  >
                    {testState.status === "testing" ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Test...
                      </>
                    ) : (
                      "Tester la connexion"
                    )}
                  </Button>
                </div>
              </div>

              <CollapsibleContent className="px-4 pb-4 pt-2 border-t space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ai-provider">Fournisseur</Label>
                    <Select
                      value={provider}
                      onValueChange={(val) => {
                        setProvider(val as AiProviderId);
                        setTestState({ status: "idle" });
                      }}
                    >
                      <SelectTrigger id="ai-provider">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(AI_PROVIDER_PRESETS).map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      {preset.description}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ai-model">Modèle</Label>
                    <Select
                      value={
                        preset.suggestedModels.some((m) => m.value === model)
                          ? model
                          : "__custom__"
                      }
                      onValueChange={(val) => {
                        if (val && val !== "__custom__") {
                          setModel(val);
                          setTestState({ status: "idle" });
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choisir un modèle" />
                      </SelectTrigger>
                      <SelectContent>
                        {preset.suggestedModels.map((m) => (
                          <SelectItem key={m.value} value={m.value}>
                            {m.label}
                          </SelectItem>
                        ))}
                        <SelectItem value="__custom__">
                          Modèle personnalisé...
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      id="ai-model"
                      value={model}
                      onChange={(e) => {
                        setModel(e.target.value);
                        setTestState({ status: "idle" });
                      }}
                      placeholder="Nom exact du modèle"
                      className="text-xs"
                    />
                  </div>
                </div>

                {provider === "openai-compatible" && (
                  <div className="space-y-2">
                    <Label htmlFor="ai-base-url">URL de l&apos;API</Label>
                    <Input
                      id="ai-base-url"
                      value={baseUrl}
                      onChange={(e) => {
                        setBaseUrl(e.target.value);
                        setTestState({ status: "idle" });
                      }}
                      placeholder="https://api.openai.com/v1"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {OPENAI_COMPATIBLE_QUICK_URLS.map((quick) => (
                        <Button
                          key={quick.label}
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="h-6 px-2 text-xs"
                          onClick={() => {
                            setBaseUrl(quick.url);
                            setModel(quick.model);
                            setTestState({ status: "idle" });
                          }}
                        >
                          {quick.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="ai-api-key">
                      Clé API (BYOK — non stockée sur le serveur)
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id="ai-api-key"
                        type={showKey ? "text" : "password"}
                        value={apiKey}
                        onChange={(e) => {
                          setApiKey(e.target.value);
                          setTestState({ status: "idle" });
                        }}
                        placeholder={preset.keyPlaceholder}
                        autoComplete="off"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => setShowKey((s) => !s)}
                        title={showKey ? "Masquer la clé" : "Afficher la clé"}
                      >
                        {showKey ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                      {apiKey && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            clearApiKey();
                            setTestState({ status: "idle" });
                          }}
                          title="Effacer la clé"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    {provider === "gemini" && !apiKey && (
                      <p className="text-xs text-muted-foreground">
                        Si ce champ est vide, le serveur utilisera{" "}
                        <code>GEMINI_API_KEY</code> s&apos;il est configuré.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ai-storage-mode">Stockage de la clé</Label>
                    <Select
                      value={storageMode}
                      onValueChange={(val) =>
                        setStorageMode(val as KeyStorageMode)
                      }
                    >
                      <SelectTrigger id="ai-storage-mode">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="session">
                          Session uniquement
                        </SelectItem>
                        <SelectItem value="local">
                          Mémoriser (localStorage)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Restauration locale uniquement dans votre navigateur.
                    </p>
                  </div>
                </div>

                {testState.status === "error" && (
                  <p className="text-xs text-destructive">{testState.message}</p>
                )}
              </CollapsibleContent>
            </Collapsible>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="kpi"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>KPI à optimiser</FormLabel>
                    <FormControl>
                      <Input placeholder="ex: Résultat net" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="levers"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Leviers à ajuster</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="ex: Tarification, taux d'adoption"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="constraints"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Contraintes (optionnel)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="ex: Augmentation tarifaire max 5%/an, priorité au service SPANC"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex items-center space-x-2 pt-1">
              <Switch
                id="ai-live-context"
                checked={includeLiveContext}
                onCheckedChange={setIncludeLiveContext}
              />
              <Label htmlFor="ai-live-context" className="font-normal text-sm">
                Inclure les données du scénario courant (entités, revenus, coûts)
              </Label>
            </div>

            {result && (
              <Card className="bg-muted/50 border-primary/20">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base">
                        Scénario recommandé
                      </CardTitle>
                      <Badge variant="secondary">
                        {result.source === "local"
                          ? "Simulation locale"
                          : `${preset.label} · ${model}`}
                      </Badge>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleApplyScenario}
                    >
                      <Play className="mr-1.5 h-3.5 w-3.5" />
                      Appliquer ce scénario
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="text-sm space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">
                      Tarifs +{result.priceIncrease}%/an
                    </Badge>
                    <Badge variant="outline">
                      Indexation {result.indexationRate}%/an
                    </Badge>
                    {Object.entries(result.adoptionRates).map(
                      ([service, rate]) => (
                        <Badge key={service} variant="outline">
                          {service} : {rate}%
                        </Badge>
                      )
                    )}
                  </div>
                  <div>
                    <h4 className="font-semibold">Synthèse :</h4>
                    <p className="text-muted-foreground">{result.summary}</p>
                  </div>
                  <div>
                    <h4 className="font-semibold">Justification :</h4>
                    <p className="text-muted-foreground whitespace-pre-wrap">
                      {result.rationale}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </CardContent>

          <CardFooter className="flex flex-col sm:flex-row gap-2">
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full sm:flex-1"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Optimisation en cours...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Lancer l&apos;optimisation ({preset.label})
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleLocalSimulation}
              className="w-full sm:w-auto"
            >
              Simulation locale (sans IA)
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  );
}
