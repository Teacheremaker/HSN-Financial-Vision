'use client';

import { Check, Monitor, Moon, Palette, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Label } from '@/components/ui/label';
import {
  ACCENT_PALETTES,
  useThemeStore,
  type ThemeMode,
} from '@/hooks/use-theme-store';
import { cn } from '@/lib/utils';

const MODE_OPTIONS: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Clair', Icon: Sun },
  { value: 'dark', label: 'Sombre', Icon: Moon },
  { value: 'system', label: 'Système', Icon: Monitor },
];

export function ThemeSwitcher() {
  const { mode, accent, setMode, setAccent } = useThemeStore();
  const activeAccent = ACCENT_PALETTES.find((p) => p.id === accent) ?? ACCENT_PALETTES[0];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          className="w-full justify-start gap-2 px-2 h-9 font-normal hover:bg-muted group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
          title="Apparence & thème"
        >
          <Palette className="h-4 w-4 shrink-0 text-primary" />
          <span className="truncate group-data-[collapsible=icon]:hidden">
            Apparence
          </span>
          <span
            className="ml-auto h-3 w-3 rounded-full shrink-0 border border-black/10 dark:border-white/20 group-data-[collapsible=icon]:hidden"
            style={{ backgroundColor: activeAccent.swatch }}
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-72 p-4 space-y-4">
        <div className="space-y-2">
          <Label className="text-xs font-medium text-muted-foreground">
            Thème
          </Label>
          <div className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1">
            {MODE_OPTIONS.map(({ value, label, Icon }) => {
              const isSelected = mode === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMode(value)}
                  className={cn(
                    'flex flex-col items-center justify-center gap-1 rounded-sm px-2 py-1.5 text-xs font-medium transition-colors',
                    isSelected
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-medium text-muted-foreground">
            Couleur d&apos;accentuation
          </Label>
          <div className="grid grid-cols-2 gap-2">
            {ACCENT_PALETTES.map((palette) => {
              const isSelected = accent === palette.id;
              return (
                <button
                  key={palette.id}
                  type="button"
                  onClick={() => setAccent(palette.id)}
                  className={cn(
                    'flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs transition-all',
                    isSelected
                      ? 'border-primary bg-primary/10 font-medium text-foreground'
                      : 'border-border hover:bg-muted text-muted-foreground hover:text-foreground'
                  )}
                >
                  <span
                    className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: palette.swatch }}
                  >
                    {isSelected && <Check className="h-2.5 w-2.5" />}
                  </span>
                  <span className="truncate">{palette.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
