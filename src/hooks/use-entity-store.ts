'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Entity } from '@/types';
import { initialEntities } from '@/data/entities';

type State = {
  entities: Entity[];
};

type Actions = {
  setEntities: (entities: Entity[]) => void;
  updateEntity: (id: string, columnId: string, value: unknown) => void;
  deleteEntity: (id: string) => void;
  deleteEntities: (ids: string[]) => void;
  addEntity: (entity: Entity) => void;
  removeServiceFromEntities: (serviceName: string) => void;
};

export const useEntityStore = create<State & Actions>()(
  persist(
    (set) => ({
      entities: initialEntities,
      setEntities: (entities) => set({ entities }),
      updateEntity: (id, columnId, value) =>
        set((state) => ({
          entities: state.entities.map((row) =>
            row.id === id
              ? {
                  ...row,
                  [columnId]: value,
                }
              : row
          ),
        })),
      deleteEntity: (id) =>
        set((state) => ({
          entities: state.entities.filter((entity) => entity.id !== id),
        })),
      deleteEntities: (ids) => {
        const idSet = new Set(ids);
        set((state) => ({
          entities: state.entities.filter((entity) => !idSet.has(entity.id)),
        }));
      },
      addEntity: (entity) =>
        set((state) => ({
          entities: [...state.entities, entity],
        })),
      removeServiceFromEntities: (serviceName: string) =>
        set((state) => ({
          entities: state.entities.map((entity) => ({
            ...entity,
            services: entity.services.filter((service) => service.name !== serviceName),
          })),
        })),
    }),
    {
      name: 'hsn-entities-v1',
    }
  )
);
