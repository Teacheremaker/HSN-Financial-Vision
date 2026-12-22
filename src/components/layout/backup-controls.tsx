'use client';

import { useRef } from 'react';
import { FolderDown, FolderUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useScenarioStore } from '@/hooks/use-scenario-store';
import { useServiceStore } from '@/hooks/use-service-store';
import { useEntityStore } from '@/hooks/use-entity-store';
import { useTariffStore } from '@/hooks/use-tariff-store';
import { useCostStore } from '@/hooks/use-cost-store';
import {
  buildBackupPayload,
  downloadJsonFile,
  validateBackupPayload,
} from '@/lib/backup';

export function BackupControls() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const { scenario, startYear, endYear, savedScenarios, restoreScenarioState } =
    useScenarioStore();
  const { services, setServices } = useServiceStore();
  const { entities, setEntities } = useEntityStore();
  const { tariffs, setTariffs } = useTariffStore();
  const { costs, setCosts } = useCostStore();

  const handleExportBackup = () => {
    const payload = buildBackupPayload({
      services,
      entities,
      tariffs,
      costs,
      scenario,
      startYear,
      endYear,
      savedScenarios,
    });
    downloadJsonFile(payload);
    toast({
      title: 'Sauvegarde exportée',
      description: 'Toutes vos données ont été enregistrées au format JSON.',
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const validation = validateBackupPayload(parsed);

      if (!validation.valid) {
        toast({
          variant: 'destructive',
          title: 'Sauvegarde invalide',
          description: validation.error,
        });
        return;
      }

      const { data } = validation.payload;
      setServices(data.services);
      setEntities(data.entities);
      setTariffs(data.tariffs);
      setCosts(data.costs);
      restoreScenarioState({
        scenario: data.scenario,
        startYear: data.startYear,
        endYear: data.endYear,
        savedScenarios: data.savedScenarios,
      });

      toast({
        title: 'Sauvegarde restaurée',
        description: `${data.entities.length} entités, ${data.services.length} services et ${data.savedScenarios.length} scénarios chargés.`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erreur de lecture',
        description: 'Impossible de lire ce fichier JSON.',
      });
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportFile}
      />
      <Button variant="outline" size="sm" onClick={handleExportBackup}>
        <FolderDown className="mr-2 h-4 w-4" />
        Sauvegarde JSON
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => fileInputRef.current?.click()}
      >
        <FolderUp className="mr-2 h-4 w-4" />
        Restaurer JSON
      </Button>
    </div>
  );
}
