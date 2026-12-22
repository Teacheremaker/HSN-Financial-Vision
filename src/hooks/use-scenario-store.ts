'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Service = string;

export type AdoptionRates = Record<string, number>;

export type Scenario = {
  adoptionRates: AdoptionRates;
  adoptionMilestones?: Record<string, Record<number, number>>;
  priceIncrease: number;
  indexationRate: number;
};

export type ScenarioStatus = 'brouillon' | 'a_etudier' | 'retenu' | 'rejete';

export type ScenarioGoalType =
  | 'net_result'
  | 'revenue'
  | 'adoption_rate'
  | 'cost_per_capita'
  | 'break_even_year';

export type ScenarioGoal = {
  id: string;
  label: string;
  type: ScenarioGoalType;
  targetValue: number;
  year: number;
  service?: string; // undefined or 'Tous les services' for global
};

export type SavedScenario = {
  id: string;
  name: string;
  color: string;
  rating: number; // 0 to 5
  status: ScenarioStatus;
  notes: string;
  tags: string[];
  locked: boolean;
  goals: ScenarioGoal[];
  scenario: Scenario;
  startYear: number;
  endYear: number;
  createdAt: string;
  updatedAt?: string;
};

export const SCENARIO_COLORS = [
  '#2563eb',
  '#16a34a',
  '#ea580c',
  '#9333ea',
  '#0891b2',
  '#dc2626',
  '#ca8a04',
  '#4f46e5',
];

export const SCENARIO_STATUS_META: Record<
  ScenarioStatus,
  { label: string; className: string }
> = {
  brouillon: {
    label: 'Brouillon',
    className: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  a_etudier: {
    label: 'À étudier',
    className: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
  },
  retenu: {
    label: 'Retenu',
    className: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  },
  rejete: {
    label: 'Rejeté',
    className: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  },
};

export type ScenarioTemplateId = 'prudent' | 'equilibre' | 'ambitieux';

function normalizeSavedScenario(raw: Partial<SavedScenario>, idx = 0): SavedScenario {
  return {
    id: raw.id ?? `${Date.now()}-${idx}`,
    name: raw.name?.trim() || `Scénario ${idx + 1}`,
    color: raw.color ?? SCENARIO_COLORS[idx % SCENARIO_COLORS.length],
    rating: typeof raw.rating === 'number' ? Math.max(0, Math.min(5, raw.rating)) : 0,
    status:
      raw.status && raw.status in SCENARIO_STATUS_META ? raw.status : 'brouillon',
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    locked: Boolean(raw.locked),
    goals: Array.isArray(raw.goals) ? raw.goals : [],
    scenario: raw.scenario
      ? {
          ...raw.scenario,
          adoptionRates: { ...(raw.scenario.adoptionRates ?? {}) },
        }
      : { ...initialScenarioState, adoptionRates: { ...initialScenarioState.adoptionRates } },
    startYear: typeof raw.startYear === 'number' ? raw.startYear : 2025,
    endYear: typeof raw.endYear === 'number' ? raw.endYear : 2033,
    createdAt: raw.createdAt ?? new Date().toISOString(),
    updatedAt: raw.updatedAt ?? raw.createdAt ?? new Date().toISOString(),
  };
}

export function buildScenarioTemplate(
  template: ScenarioTemplateId,
  serviceNames: string[],
  startYear: number,
  endYear: number
): Omit<SavedScenario, 'id' | 'createdAt' | 'updatedAt'> {
  const adoptionRates: AdoptionRates = {};
  const makeAdoption = (rate: number) => {
    serviceNames.forEach((s) => {
      adoptionRates[s] = rate;
    });
    return { ...adoptionRates };
  };

  if (template === 'prudent') {
    return {
      name: 'Scénario prudent',
      color: '#0891b2',
      rating: 3,
      status: 'a_etudier',
      notes: 'Hypothèse conservatrice : faible progression des tarifs et adoption progressive.',
      tags: ['prudent'],
      locked: false,
      startYear,
      endYear,
      scenario: {
        adoptionRates: makeAdoption(15),
        priceIncrease: 1,
        indexationRate: 2,
      },
      goals: [
        {
          id: `g-${Date.now()}-1`,
          label: `Adoption globale ≥ 20% en ${endYear}`,
          type: 'adoption_rate',
          targetValue: 20,
          year: endYear,
        },
        {
          id: `g-${Date.now()}-2`,
          label: `Coût / hab. ≤ 1,50 € en ${endYear}`,
          type: 'cost_per_capita',
          targetValue: 1.5,
          year: endYear,
        },
      ],
    };
  }

  if (template === 'equilibre') {
    return {
      name: 'Scénario équilibre',
      color: '#2563eb',
      rating: 4,
      status: 'a_etudier',
      notes: "Trajectoire équilibrée visant le retour à l'équilibre sans hausse tarifaire excessive.",
      tags: ['équilibre'],
      locked: false,
      startYear,
      endYear,
      scenario: {
        adoptionRates: makeAdoption(35),
        priceIncrease: 3,
        indexationRate: 1,
      },
      goals: [
        {
          id: `g-${Date.now()}-1`,
          label: `Résultat net ≥ 0 € en ${endYear}`,
          type: 'net_result',
          targetValue: 0,
          year: endYear,
        },
        {
          id: `g-${Date.now()}-2`,
          label: `Point mort atteint ≤ ${endYear}`,
          type: 'break_even_year',
          targetValue: endYear,
          year: endYear,
        },
      ],
    };
  }

  return {
    name: 'Scénario ambitieux',
    color: '#16a34a',
    rating: 4,
    status: 'brouillon',
    notes: 'Déploiement rapide auprès des collectivités inactives et revalorisation tarifaire soutenue.',
    tags: ['ambitieux', 'croissance'],
    locked: false,
    startYear,
    endYear,
    scenario: {
      adoptionRates: makeAdoption(60),
      priceIncrease: 5,
      indexationRate: 1,
    },
    goals: [
      {
        id: `g-${Date.now()}-1`,
        label: `Résultat net ≥ 20 000 € en ${endYear}`,
        type: 'net_result',
        targetValue: 20000,
        year: endYear,
      },
      {
        id: `g-${Date.now()}-2`,
        label: `Adoption globale ≥ 50% en ${endYear}`,
        type: 'adoption_rate',
        targetValue: 50,
        year: endYear,
      },
    ],
  };
}

type State = {
  scenario: Scenario;
  startYear: number;
  endYear: number;
  autoSave: boolean;
  savedScenarios: SavedScenario[];
};

type SavedScenarioPatch = Partial<
  Omit<SavedScenario, 'id' | 'createdAt' | 'scenario'> & {
    scenario: Partial<Scenario>;
  }
>;

type Actions = {
  updateScenarioValue: <K extends keyof Omit<Scenario, 'adoptionRates'>>(
    param: K,
    value: Scenario[K]
  ) => void;
  updateAdoptionRate: (service: Service, value: number) => void;
  addServiceToScenario: (serviceName: string) => void;
  removeServiceFromScenario: (serviceName: string) => void;
  setStartYear: (year: number) => void;
  setEndYear: (year: number) => void;
  setAutoSave: (enabled: boolean) => void;
  saveScenario: (name: string) => string | null;
  createSavedScenario: (
    payload: Omit<SavedScenario, 'id' | 'createdAt' | 'updatedAt'>
  ) => string;
  duplicateSavedScenario: (id: string) => string | null;
  updateSavedScenario: (id: string, patch: SavedScenarioPatch) => void;
  toggleScenarioLock: (id: string) => void;
  addGoalToScenario: (scenarioId: string, goal: Omit<ScenarioGoal, 'id'>) => void;
  updateGoalInScenario: (
    scenarioId: string,
    goalId: string,
    patch: Partial<Omit<ScenarioGoal, 'id'>>
  ) => void;
  deleteGoalFromScenario: (scenarioId: string, goalId: string) => void;
  loadScenario: (id: string) => void;
  deleteScenario: (id: string) => void;
  resetScenario: () => void;
  restoreScenarioState: (payload: {
    scenario: Scenario;
    startYear: number;
    endYear: number;
    savedScenarios: SavedScenario[];
  }) => void;
};

// Hardcoded to match initial services and avoid circular dependency during store initialization.
const initialAdoptionRates: AdoptionRates = {
  GEOTER: 0,
  SPANC: 0,
  ROUTE: 0,
  ADS: 0,
};

export const initialScenarioState: Scenario = {
  adoptionRates: initialAdoptionRates,
  priceIncrease: 0,
  indexationRate: 1,
};

export const useScenarioStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      scenario: initialScenarioState,
      startYear: 2025,
      endYear: 2033,
      autoSave: true,
      savedScenarios: [],
      updateScenarioValue: (param, value) =>
        set((state) => ({
          scenario: {
            ...state.scenario,
            [param]: value,
          },
        })),
      updateAdoptionRate: (service, value) =>
        set((state) => ({
          scenario: {
            ...state.scenario,
            adoptionRates: {
              ...state.scenario.adoptionRates,
              [service]: value,
            },
          },
        })),
      addServiceToScenario: (serviceName: string) =>
        set((state) => ({
          scenario: {
            ...state.scenario,
            adoptionRates: {
              ...state.scenario.adoptionRates,
              [serviceName]: 0,
            },
          },
        })),
      removeServiceFromScenario: (serviceName: string) =>
        set((state) => {
          const newAdoptionRates = { ...state.scenario.adoptionRates };
          delete newAdoptionRates[serviceName];
          return {
            scenario: {
              ...state.scenario,
              adoptionRates: newAdoptionRates,
            },
          };
        }),
      setStartYear: (year) => set({ startYear: year }),
      setEndYear: (year) => set({ endYear: year }),
      setAutoSave: (enabled) => set({ autoSave: enabled }),
      saveScenario: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return null;
        const { scenario, startYear, endYear, savedScenarios } = get();
        const id = `sc-${Date.now()}`;
        const now = new Date().toISOString();
        const entry = normalizeSavedScenario(
          {
            id,
            name: trimmed,
            color: SCENARIO_COLORS[savedScenarios.length % SCENARIO_COLORS.length],
            scenario: {
              ...scenario,
              adoptionRates: { ...scenario.adoptionRates },
            },
            startYear,
            endYear,
            createdAt: now,
            updatedAt: now,
          },
          savedScenarios.length
        );
        set({ savedScenarios: [entry, ...savedScenarios] });
        return id;
      },
      createSavedScenario: (payload) => {
        const id = `sc-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const now = new Date().toISOString();
        const entry = normalizeSavedScenario({
          ...payload,
          id,
          createdAt: now,
          updatedAt: now,
        });
        set((state) => ({
          savedScenarios: [...state.savedScenarios, entry],
        }));
        return id;
      },
      duplicateSavedScenario: (id) => {
        const source = get().savedScenarios.find((s) => s.id === id);
        if (!source) return null;
        const newId = `sc-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const now = new Date().toISOString();
        const copy: SavedScenario = {
          ...source,
          id: newId,
          name: `${source.name} (copie)`,
          locked: false,
          status: 'brouillon',
          scenario: {
            ...source.scenario,
            adoptionRates: { ...source.scenario.adoptionRates },
          },
          tags: [...source.tags],
          goals: source.goals.map((g, i) => ({ ...g, id: `g-${Date.now()}-${i}` })),
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          savedScenarios: [...state.savedScenarios, copy],
        }));
        return newId;
      },
      updateSavedScenario: (id, patch) =>
        set((state) => ({
          savedScenarios: state.savedScenarios.map((item) => {
            if (item.id !== id) return item;
            const nextScenario = patch.scenario
              ? {
                  ...item.scenario,
                  ...patch.scenario,
                  adoptionRates: patch.scenario.adoptionRates
                    ? { ...item.scenario.adoptionRates, ...patch.scenario.adoptionRates }
                    : item.scenario.adoptionRates,
                }
              : item.scenario;
            return {
              ...item,
              ...patch,
              scenario: nextScenario,
              updatedAt: new Date().toISOString(),
            };
          }),
        })),
      toggleScenarioLock: (id) =>
        set((state) => ({
          savedScenarios: state.savedScenarios.map((item) =>
            item.id === id
              ? { ...item, locked: !item.locked, updatedAt: new Date().toISOString() }
              : item
          ),
        })),
      addGoalToScenario: (scenarioId, goal) =>
        set((state) => ({
          savedScenarios: state.savedScenarios.map((item) => {
            if (item.id !== scenarioId) return item;
            const newGoal: ScenarioGoal = {
              ...goal,
              id: `g-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            };
            return {
              ...item,
              goals: [...item.goals, newGoal],
              updatedAt: new Date().toISOString(),
            };
          }),
        })),
      updateGoalInScenario: (scenarioId, goalId, patch) =>
        set((state) => ({
          savedScenarios: state.savedScenarios.map((item) => {
            if (item.id !== scenarioId) return item;
            return {
              ...item,
              goals: item.goals.map((g) => (g.id === goalId ? { ...g, ...patch } : g)),
              updatedAt: new Date().toISOString(),
            };
          }),
        })),
      deleteGoalFromScenario: (scenarioId, goalId) =>
        set((state) => ({
          savedScenarios: state.savedScenarios.map((item) => {
            if (item.id !== scenarioId) return item;
            return {
              ...item,
              goals: item.goals.filter((g) => g.id !== goalId),
              updatedAt: new Date().toISOString(),
            };
          }),
        })),
      loadScenario: (id) => {
        const found = get().savedScenarios.find((s) => s.id === id);
        if (!found) return;
        set({
          scenario: {
            ...found.scenario,
            adoptionRates: { ...found.scenario.adoptionRates },
          },
          startYear: found.startYear,
          endYear: found.endYear,
        });
      },
      deleteScenario: (id) =>
        set((state) => ({
          savedScenarios: state.savedScenarios.filter((s) => s.id !== id),
        })),
      resetScenario: () =>
        set({
          scenario: {
            ...initialScenarioState,
            adoptionRates: { ...initialScenarioState.adoptionRates },
          },
          startYear: 2025,
          endYear: 2033,
        }),
      restoreScenarioState: ({ scenario, startYear, endYear, savedScenarios }) =>
        set({
          scenario: {
            ...scenario,
            adoptionRates: { ...scenario.adoptionRates },
          },
          startYear,
          endYear,
          savedScenarios: savedScenarios.map((item, idx) =>
            normalizeSavedScenario(item, idx)
          ),
        }),
    }),
    {
      name: 'hsn-scenario-v1',
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<State>;
        return {
          ...currentState,
          ...persisted,
          savedScenarios: Array.isArray(persisted.savedScenarios)
            ? persisted.savedScenarios.map((item, idx) =>
                normalizeSavedScenario(item, idx)
              )
            : currentState.savedScenarios,
        };
      },
      partialize: (state) => {
        if (!state.autoSave) {
          return {
            autoSave: state.autoSave,
            savedScenarios: state.savedScenarios,
          };
        }
        return state;
      },
    }
  )
);
