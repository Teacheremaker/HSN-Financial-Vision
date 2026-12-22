'use client';

import { useEffect } from 'react';
import { applyThemeToDocument, useThemeStore } from '@/hooks/use-theme-store';

export function ThemeProvider() {
  const mode = useThemeStore((s) => s.mode);
  const accent = useThemeStore((s) => s.accent);

  useEffect(() => {
    applyThemeToDocument(mode, accent);

    if (mode !== 'system' || typeof window === 'undefined') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => applyThemeToDocument('system', accent);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [mode, accent]);

  return null;
}
