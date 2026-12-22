'use client';

import { create } from 'zustand';
import { AI_PROVIDER_PRESETS, type AiProviderId } from '@/lib/ai-providers';

export type KeyStorageMode = 'session' | 'local';

type StoredSettings = {
  provider: AiProviderId;
  model: string;
  baseUrl: string;
  storageMode: KeyStorageMode;
  apiKey: string;
};

const STORAGE_KEY = 'hsn-ai-settings-v1';

const defaultSettings: StoredSettings = {
  provider: 'gemini',
  model: AI_PROVIDER_PRESETS.gemini.defaultModel,
  baseUrl: AI_PROVIDER_PRESETS.gemini.defaultBaseUrl,
  storageMode: 'session',
  apiKey: '',
};

function readInitialSettings(): StoredSettings {
  if (typeof window === 'undefined') return defaultSettings;
  try {
    const fromSession = window.sessionStorage.getItem(STORAGE_KEY);
    if (fromSession) {
      return { ...defaultSettings, ...JSON.parse(fromSession), storageMode: 'session' };
    }
    const fromLocal = window.localStorage.getItem(STORAGE_KEY);
    if (fromLocal) {
      return { ...defaultSettings, ...JSON.parse(fromLocal), storageMode: 'local' };
    }
  } catch {
    // Ignore storage read errors
  }
  return defaultSettings;
}

function persistSettings(next: StoredSettings): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(next);
    if (next.storageMode === 'local') {
      window.localStorage.setItem(STORAGE_KEY, serialized);
      window.sessionStorage.removeItem(STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(STORAGE_KEY, serialized);
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage write errors
  }
}

type Actions = {
  hydrate: () => void;
  setProvider: (provider: AiProviderId) => void;
  setModel: (model: string) => void;
  setBaseUrl: (baseUrl: string) => void;
  setApiKey: (apiKey: string) => void;
  setStorageMode: (mode: KeyStorageMode) => void;
  clearApiKey: () => void;
};

export const useAiSettingsStore = create<StoredSettings & Actions>((set, get) => ({
  ...defaultSettings,
  hydrate: () => {
    set(readInitialSettings());
  },
  setProvider: (provider) => {
    const preset = AI_PROVIDER_PRESETS[provider];
    const next: StoredSettings = {
      provider,
      model: preset.defaultModel,
      baseUrl: preset.defaultBaseUrl,
      storageMode: get().storageMode,
      apiKey: get().apiKey,
    };
    persistSettings(next);
    set(next);
  },
  setModel: (model) => {
    const next = { ...getStateSnapshot(get()), model };
    persistSettings(next);
    set({ model });
  },
  setBaseUrl: (baseUrl) => {
    const next = { ...getStateSnapshot(get()), baseUrl };
    persistSettings(next);
    set({ baseUrl });
  },
  setApiKey: (apiKey) => {
    const next = { ...getStateSnapshot(get()), apiKey };
    persistSettings(next);
    set({ apiKey });
  },
  setStorageMode: (storageMode) => {
    const next = { ...getStateSnapshot(get()), storageMode };
    persistSettings(next);
    set({ storageMode });
  },
  clearApiKey: () => {
    const next = { ...getStateSnapshot(get()), apiKey: '' };
    persistSettings(next);
    set({ apiKey: '' });
  },
}));

function getStateSnapshot(state: StoredSettings & Actions): StoredSettings {
  return {
    provider: state.provider,
    model: state.model,
    baseUrl: state.baseUrl,
    storageMode: state.storageMode,
    apiKey: state.apiKey,
  };
}
