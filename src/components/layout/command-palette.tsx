'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Coins,
  Euro,
  FileText,
  FolderDown,
  Layers,
  LayoutDashboard,
  Moon,
  Sheet,
  Sun,
  Users,
  Wrench,
} from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { useScenarioStore } from '@/hooks/use-scenario-store';
import { useServiceStore } from '@/hooks/use-service-store';
import { useEntityStore } from '@/hooks/use-entity-store';
import { useTariffStore } from '@/hooks/use-tariff-store';
import { useCostStore } from '@/hooks/use-cost-store';
import { useThemeStore } from '@/hooks/use-theme-store';
import { buildBackupPayload, downloadJsonFile } from '@/lib/backup';

const NAV_ITEMS = [
  { href: '/', label: 'Tableau de bord', Icon: LayoutDashboard },
  { href: '/scenarios', label: 'Scénarios & Objectifs', Icon: Layers },
  { href: '/scenarios/report', label: 'Fiche de décision (PDF / Impression)', Icon: FileText },
  { href: '/entities', label: 'Entités', Icon: Users },
  { href: '/revenues', label: 'Recettes', Icon: Euro },
  { href: '/tariffs', label: 'Tarifs', Icon: Sheet },
  { href: '/costs', label: 'Coûts opérationnels', Icon: Coins },
  { href: '/services', label: 'Services', Icon: Wrench },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const { scenario, startYear, endYear, savedScenarios, loadScenario } =
    useScenarioStore();
  const { services } = useServiceStore();
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs } = useCostStore();
  const { setMode } = useThemeStore();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const runAction = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Rechercher une page, un scénario ou une action…" />
      <CommandList>
        <CommandEmpty>Aucun résultat.</CommandEmpty>

        <CommandGroup heading="Navigation">
          {NAV_ITEMS.map(({ href, label, Icon }) => (
            <CommandItem
              key={href}
              onSelect={() => runAction(() => router.push(href))}
            >
              <Icon className="mr-2 h-4 w-4" />
              <span>{label}</span>
            </CommandItem>
          ))}
        </CommandGroup>

        {savedScenarios.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Activer un scénario">
              {savedScenarios.map((item) => (
                <CommandItem
                  key={item.id}
                  onSelect={() =>
                    runAction(() => {
                      loadScenario(item.id);
                      router.push('/');
                    })
                  }
                >
                  <span
                    className="mr-2 h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span>{item.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />
        <CommandGroup heading="Actions rapides">
          <CommandItem
            onSelect={() =>
              runAction(() =>
                downloadJsonFile(
                  buildBackupPayload({
                    services,
                    entities,
                    tariffs,
                    costs,
                    scenario,
                    startYear,
                    endYear,
                    savedScenarios,
                  })
                )
              )
            }
          >
            <FolderDown className="mr-2 h-4 w-4" />
            <span>Exporter une sauvegarde JSON</span>
          </CommandItem>
          <CommandItem onSelect={() => runAction(() => setMode('light'))}>
            <Sun className="mr-2 h-4 w-4" />
            <span>Passer en thème clair</span>
          </CommandItem>
          <CommandItem onSelect={() => runAction(() => setMode('dark'))}>
            <Moon className="mr-2 h-4 w-4" />
            <span>Passer en thème sombre</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
