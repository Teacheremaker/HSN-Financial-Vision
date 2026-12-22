import type { Entity, OperationalCost, ServiceDefinition, Tariff } from '@/types';
import type { SavedScenario, Scenario } from '@/hooks/use-scenario-store';

export const BACKUP_SCHEMA_VERSION = 1;

export type HsnBackupPayload = {
  app: 'HSN-Financial-Vision';
  version: number;
  exportedAt: string;
  data: {
    services: ServiceDefinition[];
    entities: Entity[];
    tariffs: Tariff[];
    costs: OperationalCost[];
    scenario: Scenario;
    startYear: number;
    endYear: number;
    savedScenarios: SavedScenario[];
  };
};

export function buildBackupPayload(data: HsnBackupPayload['data']): HsnBackupPayload {
  return {
    app: 'HSN-Financial-Vision',
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export function validateBackupPayload(raw: unknown): {
  valid: true;
  payload: HsnBackupPayload;
} | {
  valid: false;
  error: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Le fichier JSON ne contient pas un objet valide.' };
  }

  const candidate = raw as Partial<HsnBackupPayload>;
  if (candidate.app !== 'HSN-Financial-Vision') {
    return {
      valid: false,
      error: "Ce fichier n'est pas une sauvegarde HSN-Financial-Vision valide.",
    };
  }

  if (!candidate.data || typeof candidate.data !== 'object') {
    return { valid: false, error: 'Section "data" manquante dans la sauvegarde.' };
  }

  const { services, entities, tariffs, costs, scenario, startYear, endYear, savedScenarios } =
    candidate.data;

  if (!Array.isArray(services) || !Array.isArray(entities) || !Array.isArray(tariffs) || !Array.isArray(costs)) {
    return {
      valid: false,
      error: 'Les collections services, entities, tariffs ou costs sont invalides.',
    };
  }

  if (!scenario || typeof scenario !== 'object' || typeof scenario.priceIncrease !== 'number' || typeof scenario.indexationRate !== 'number') {
    return { valid: false, error: 'Les paramètres de scénario sont invalides.' };
  }

  if (typeof startYear !== 'number' || typeof endYear !== 'number' || startYear >= endYear) {
    return { valid: false, error: 'La période de projection est invalide.' };
  }

  if (!Array.isArray(savedScenarios)) {
    return { valid: false, error: 'La liste des scénarios enregistrés est invalide.' };
  }

  return { valid: true, payload: candidate as HsnBackupPayload };
}

export function downloadJsonFile(payload: HsnBackupPayload, filename?: string): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename ?? `hsn-sauvegarde-${dateStamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
