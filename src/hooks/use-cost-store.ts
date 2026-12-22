'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { OperationalCost } from '@/types';
import { initialCosts } from '@/data/costs';

type State = {
  costs: OperationalCost[];
};

type Actions = {
  setCosts: (costs: OperationalCost[]) => void;
  updateCost: (id: string, field: keyof OperationalCost, value: unknown) => void;
  addCost: (cost: OperationalCost) => void;
  deleteCost: (id: string) => void;
  deleteCostsByService: (serviceName: string) => void;
};

export const useCostStore = create<State & Actions>()(
  persist(
    (set) => ({
      costs: initialCosts,
      setCosts: (costs) => set({ costs }),
      updateCost: (id, field, value) =>
        set((state) => ({
          costs: state.costs.map((cost) =>
            cost.id === id ? { ...cost, [field]: value } : cost
          ),
        })),
      addCost: (cost) =>
        set((state) => ({
          costs: [...state.costs, cost],
        })),
      deleteCost: (id) =>
        set((state) => ({
          costs: state.costs.filter((cost) => cost.id !== id),
        })),
      deleteCostsByService: (serviceName) =>
        set((state) => ({
          costs: state.costs.filter((cost) => cost.service !== serviceName),
        })),
    }),
    {
      name: 'hsn-costs-v1',
    }
  )
);
