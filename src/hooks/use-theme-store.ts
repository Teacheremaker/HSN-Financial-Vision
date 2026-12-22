'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeMode = 'light' | 'dark' | 'system';

export type AccentPaletteId =
  | 'blue'
  | 'emerald'
  | 'indigo'
  | 'teal'
  | 'amber'
  | 'rose';

export const ACCENT_PALETTES: {
  id: AccentPaletteId;
  label: string;
  swatch: string;
}[] = [
  { id: 'blue', label: 'Bleu', swatch: '#2563eb' },
  { id: 'emerald', label: 'Émeraude', swatch: '#059669' },
  { id: 'indigo', label: 'Indigo', swatch: '#4f46e5' },
  { id: 'teal', label: 'Sarcelle', swatch: '#0d9488' },
  { id: 'amber', label: 'Ambre', swatch: '#d97706' },
  { id: 'rose', label: 'Rose', swatch: '#e11d48' },
];

export function applyThemeToDocument(mode: ThemeMode, accent: AccentPaletteId): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark);

  root.classList.toggle('dark', isDark);
  root.setAttribute('data-accent', accent);
}

type State = {
  mode: ThemeMode;
  accent: AccentPaletteId;
};

type Actions = {
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentPaletteId) => void;
};

export const useThemeStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      mode: 'light',
      accent: 'blue',
      setMode: (mode) => {
        applyThemeToDocument(mode, get().accent);
        set({ mode });
      },
      setAccent: (accent) => {
        applyThemeToDocument(get().mode, accent);
        set({ accent });
      },
    }),
    {
      name: 'hsn-theme-v1',
    }
  )
);
