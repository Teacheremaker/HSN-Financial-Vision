import { z } from 'zod';

export type AiProviderId = 'gemini' | 'openrouter' | 'openai-compatible';

export type AiProviderPreset = {
  id: AiProviderId;
  label: string;
  description: string;
  defaultBaseUrl: string;
  defaultModel: string;
  suggestedModels: { value: string; label: string }[];
  keyPlaceholder: string;
  docsUrl: string;
};

export const AI_PROVIDER_PRESETS: Record<AiProviderId, AiProviderPreset> = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    description: 'Quota gratuit officiel via Google AI Studio (ou clé serveur GEMINI_API_KEY).',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.0-flash',
    suggestedModels: [
      { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (recommandé)' },
      { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
      { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
    ],
    keyPlaceholder: 'AIza...',
    docsUrl: 'https://aistudio.google.com/app/apikey',
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    description: 'Une seule clé pour accéder à des dizaines de modèles gratuits (:free) et payants.',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    suggestedModels: [
      { value: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (gratuit)' },
      { value: 'mistralai/mistral-small-3.1-24b-instruct:free', label: 'Mistral Small 3.1 (gratuit)' },
      { value: 'google/gemini-2.0-flash-exp:free', label: 'Gemini 2.0 Flash Exp (gratuit)' },
      { value: 'openai/gpt-4o-mini', label: 'GPT-4o mini (payant)' },
      { value: 'anthropic/claude-3.5-haiku', label: 'Claude 3.5 Haiku (payant)' },
    ],
    keyPlaceholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
  },
  'openai-compatible': {
    id: 'openai-compatible',
    label: 'Compatible OpenAI',
    description: 'OpenAI, Groq (rapide & gratuit), Mistral, DeepSeek ou Ollama en local.',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: [
      { value: 'gpt-4o-mini', label: 'OpenAI · gpt-4o-mini' },
      { value: 'llama-3.3-70b-versatile', label: 'Groq · llama-3.3-70b-versatile' },
      { value: 'mistral-small-latest', label: 'Mistral · mistral-small-latest' },
      { value: 'deepseek-chat', label: 'DeepSeek · deepseek-chat' },
      { value: 'llama3.2', label: 'Ollama (local) · llama3.2' },
    ],
    keyPlaceholder: 'sk-... (optionnel pour Ollama local)',
    docsUrl: 'https://platform.openai.com/api-keys',
  },
};

export const AiConnectionSchema = z.object({
  provider: z.enum(['gemini', 'openrouter', 'openai-compatible']),
  model: z.string().trim().min(1, 'Veuillez spécifier un modèle.'),
  apiKey: z.string().trim().optional(),
  baseUrl: z.string().trim().optional(),
});

export type AiConnectionConfig = z.infer<typeof AiConnectionSchema>;

export const AiOptimizeRequestSchema = z.object({
  connection: AiConnectionSchema,
  kpi: z.string().trim().min(3, 'Le KPI doit contenir au moins 3 caractères.'),
  levers: z.string().trim().min(3, 'Les leviers doivent contenir au moins 3 caractères.'),
  constraints: z.string().optional(),
  historicalData: z.string().optional(),
  serviceNames: z.array(z.string().min(1)).default([]),
  currentScenario: z.object({
    adoptionRates: z.record(z.string(), z.number()),
    priceIncrease: z.number(),
    indexationRate: z.number(),
  }),
});

export type AiOptimizeRequest = z.infer<typeof AiOptimizeRequestSchema>;

const clampPercent = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export const AiOptimizationSuggestionSchema = z.object({
  priceIncrease: z.number().min(0).max(100).transform(clampPercent),
  indexationRate: z.number().min(0).max(100).transform(clampPercent),
  adoptionRates: z.record(z.string(), z.number().min(0).max(100)).transform((rec) => {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(rec)) {
      out[k] = clampPercent(v);
    }
    return out;
  }),
  summary: z.string().min(1),
  rationale: z.string().min(1),
  source: z.enum(['ai', 'local']).optional(),
});

export type AiOptimizationSuggestion = z.infer<typeof AiOptimizationSuggestionSchema>;

export function normalizeBaseUrl(rawUrl: string | undefined, provider: AiProviderId): string {
  const candidate = (rawUrl?.trim() || AI_PROVIDER_PRESETS[provider].defaultBaseUrl).replace(/\/+$/, '');
  const parsed = new URL(candidate);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error("L'URL du fournisseur doit commencer par http:// ou https://.");
  }
  return candidate;
}

export function buildOptimizationPrompt(input: Omit<AiOptimizeRequest, 'connection'>): {
  systemPrompt: string;
  userPrompt: string;
} {
  const servicesList = input.serviceNames.length > 0 ? input.serviceNames.join(', ') : 'aucun';

  const systemPrompt = [
    'Tu es un analyste financier expert spécialisé dans les syndicats mixtes et collectivités territoriales françaises.',
    'Tu dois proposer des paramètres chiffrés réalistes pour optimiser le KPI demandé.',
    'Réponds EXCLUSIVEMENT par un objet JSON valide, sans texte avant ni après, sans balise markdown, avec exactement les clés suivantes :',
    '{',
    '  "priceIncrease": <entier entre 0 et 100 représentant la hausse tarifaire annuelle en %>,',
    '  "indexationRate": <entier entre 0 et 100 représentant le taux d\'indexation annuel des coûts en %>,',
    `  "adoptionRates": { <un entier entre 0 et 100 pour chacun de ces services : ${servicesList}> },`,
    '  "summary": "<résumé court en français des paramètres recommandés>",',
    '  "rationale": "<justification claire et concise en français s\'appuyant sur les données fournies>"',
    '}',
  ].join('\n');

  const parts = [
    `KPI à optimiser : ${input.kpi}`,
    `Leviers à ajuster : ${input.levers}`,
    `Services disponibles : ${servicesList}`,
    `Scénario actuel : hausse tarifs = ${input.currentScenario.priceIncrease}%, indexation coûts = ${input.currentScenario.indexationRate}%, taux d'adoption = ${JSON.stringify(input.currentScenario.adoptionRates)}`,
  ];

  if (input.constraints?.trim()) {
    parts.push(`Contraintes : ${input.constraints.trim()}`);
  }
  if (input.historicalData?.trim()) {
    parts.push(`Contexte financier actuel :\n${input.historicalData.trim()}`);
  }

  return { systemPrompt, userPrompt: parts.join('\n\n') };
}

export function parseStructuredOptimization(
  rawText: string,
  allowedServices: string[]
): AiOptimizationSuggestion {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("La réponse de l'IA ne contient pas d'objet JSON valide.");
  }

  const jsonString = candidate.slice(firstBrace, lastBrace + 1);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error("Impossible d'analyser le JSON retourné par le modèle IA.");
  }

  const validated = AiOptimizationSuggestionSchema.parse(parsed);

  if (allowedServices.length > 0) {
    const filteredAdoption: Record<string, number> = {};
    for (const service of allowedServices) {
      if (service in validated.adoptionRates) {
        filteredAdoption[service] = validated.adoptionRates[service];
      }
    }
    return {
      ...validated,
      adoptionRates: filteredAdoption,
      source: 'ai',
    };
  }

  return { ...validated, source: 'ai' };
}

export function runLocalOptimizationHeuristic(params: {
  kpi: string;
  serviceNames: string[];
  currentScenario: {
    adoptionRates: Record<string, number>;
    priceIncrease: number;
    indexationRate: number;
  };
  netResultEndYear: number;
}): AiOptimizationSuggestion {
  const { kpi, serviceNames, currentScenario, netResultEndYear } = params;
  const kpiLower = kpi.toLowerCase();
  const isDeficit = netResultEndYear < 0;

  let priceIncrease = currentScenario.priceIncrease;
  let indexationRate = currentScenario.indexationRate;
  const adoptionRates: Record<string, number> = {};

  if (kpiLower.includes('adoption')) {
    priceIncrease = Math.min(2, Math.max(0, currentScenario.priceIncrease));
    indexationRate = Math.max(1, currentScenario.indexationRate);
    for (const service of serviceNames) {
      const current = currentScenario.adoptionRates[service] ?? 0;
      adoptionRates[service] = Math.min(100, Math.max(current + 20, 35));
    }
  } else if (isDeficit) {
    priceIncrease = Math.min(8, Math.max(currentScenario.priceIncrease + 3, 4));
    indexationRate = Math.min(currentScenario.indexationRate, 1);
    for (const service of serviceNames) {
      const current = currentScenario.adoptionRates[service] ?? 0;
      adoptionRates[service] = Math.min(100, Math.max(current + 15, 25));
    }
  } else {
    priceIncrease = Math.min(5, Math.max(currentScenario.priceIncrease + 1, 2));
    indexationRate = Math.max(1, currentScenario.indexationRate);
    for (const service of serviceNames) {
      const current = currentScenario.adoptionRates[service] ?? 0;
      adoptionRates[service] = Math.min(100, Math.max(current + 10, 20));
    }
  }

  const adoptionSummary = serviceNames
    .map((s) => `${s} ${adoptionRates[s]}%`)
    .join(', ');

  return {
    priceIncrease,
    indexationRate,
    adoptionRates,
    source: 'local',
    summary: `Tarifs +${priceIncrease}%/an, indexation ${indexationRate}%/an, adoption cible : ${adoptionSummary || 'aucun service'}.`,
    rationale: isDeficit
      ? "Simulation locale heuristique : le scénario actuel affiche un résultat net négatif en fin de période. La proposition combine une hausse tarifaire modérée, une maîtrise de l'indexation des coûts et un élargissement progressif des adhésions pour rapprocher le point mort."
      : "Simulation locale heuristique : le scénario actuel est déjà à l'équilibre ou excédentaire. La proposition privilégie une croissance progressive de l'adoption tout en limitant la hausse tarifaire.",
  };
}
