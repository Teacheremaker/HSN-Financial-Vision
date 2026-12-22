import type { Entity, OperationalCost, ServiceDefinition, Tariff } from '@/types';
import { getTariffPriceForEntity } from '@/lib/projections';

export type AuditSeverity = 'warning' | 'info' | 'error';

export type DataAuditIssue = {
  id: string;
  severity: AuditSeverity;
  category: 'tarifs' | 'entites' | 'couts' | 'services';
  title: string;
  description: string;
  count?: number;
};

export function runDataAudit(params: {
  entities: Entity[];
  tariffs: Tariff[];
  costs: OperationalCost[];
  services: ServiceDefinition[];
}): DataAuditIssue[] {
  const { entities, tariffs, costs, services } = params;
  const issues: DataAuditIssue[] = [];

  // 1. Active entities with a subscribed service that resolves to 0 € tariff
  const zeroTariffSubs: string[] = [];
  for (const entity of entities) {
    if (entity.statut !== 'Actif') continue;
    for (const sub of entity.services) {
      const price = getTariffPriceForEntity(entity, sub.name, tariffs);
      if (price <= 0) {
        zeroTariffSubs.push(`${entity.nom} (${sub.name})`);
      }
    }
  }
  if (zeroTariffSubs.length > 0) {
    const sample = zeroTariffSubs.slice(0, 4).join(', ');
    issues.push({
      id: 'zero-tariff-active',
      severity: 'warning',
      category: 'tarifs',
      title: `${zeroTariffSubs.length} adhésion(s) active(s) à 0 €`,
      description: `Aucune strate tarifaire positive trouvée pour : ${sample}${
        zeroTariffSubs.length > 4 ? '…' : ''
      }.`,
      count: zeroTariffSubs.length,
    });
  }

  // 2. Duplicate entity names (case-insensitive)
  const nameCounts = new Map<string, number>();
  for (const entity of entities) {
    const key = entity.nom.trim().toLowerCase();
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  const duplicates = Array.from(nameCounts.entries()).filter(([, c]) => c > 1);
  if (duplicates.length > 0) {
    issues.push({
      id: 'duplicate-entities',
      severity: 'warning',
      category: 'entites',
      title: `${duplicates.length} nom(s) de collectivité en doublon`,
      description: `Vérifiez les doublons potentiels dans la page Entités : ${duplicates
        .slice(0, 3)
        .map(([n]) => n)
        .join(', ')}.`,
      count: duplicates.length,
    });
  }

  // 3. Services without any tariff or cost
  for (const service of services) {
    const hasTariff = tariffs.some((t) => t.service === service.name);
    const hasCost = costs.some((c) => c.service === service.name);
    if (!hasTariff) {
      issues.push({
        id: `service-no-tariff-${service.name}`,
        severity: 'error',
        category: 'services',
        title: `Service « ${service.name} » sans tarif`,
        description: `Ajoutez une grille tarifaire pour calculer les recettes de ${service.name}.`,
      });
    }
    if (!hasCost) {
      issues.push({
        id: `service-no-cost-${service.name}`,
        severity: 'info',
        category: 'services',
        title: `Service « ${service.name} » sans coût direct`,
        description: `Seuls les coûts mutualisés (Global) sont imputés à ${service.name}.`,
      });
    }
  }

  // 4. Amortization costs missing start year or duration
  const invalidAmort = costs.filter(
    (c) =>
      c.category === 'Amortissement' &&
      (!c.amortizationStartYear || !c.amortizationDuration || c.amortizationDuration <= 0)
  );
  if (invalidAmort.length > 0) {
    issues.push({
      id: 'invalid-amortization',
      severity: 'warning',
      category: 'couts',
      title: `${invalidAmort.length} amortissement(s) incomplet(s)`,
      description: `Définissez une année de début et une durée (> 0) pour : ${invalidAmort
        .slice(0, 3)
        .map((c) => c.costItem)
        .join(', ')}.`,
      count: invalidAmort.length,
    });
  }

  return issues;
}
