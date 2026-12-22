'use client';

import * as XLSX from 'xlsx';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useScenarioStore } from '@/hooks/use-scenario-store';
import { useServiceStore } from '@/hooks/use-service-store';
import { useEntityStore } from '@/hooks/use-entity-store';
import { useTariffStore } from '@/hooks/use-tariff-store';
import { useCostStore } from '@/hooks/use-cost-store';
import {
  ALL_SERVICES_LABEL,
  calculateAnnualCosts,
  calculateAnnualRevenue,
  calculateServiceProfitability,
  getProjectionYears,
} from '@/lib/projections';

export function DashboardExportButton() {
  const { scenario, startYear, endYear } = useScenarioStore();
  const { services } = useServiceStore();
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs } = useCostStore();

  const handleExport = () => {
    const serviceNames = services.map((s) => s.name);
    const years = getProjectionYears(startYear, endYear);

    const summaryRows = years.map((year) => {
      const revenue = calculateAnnualRevenue({
        year,
        startYear,
        services: serviceNames,
        entities,
        tariffs,
        scenario,
      });
      const totalCosts = calculateAnnualCosts({
        year,
        startYear,
        costs,
        serviceFilter: ALL_SERVICES_LABEL,
        indexationRate: scenario.indexationRate,
      });
      return {
        Année: year,
        'Recettes de base (€)': Math.round(revenue.baseRevenue),
        "Recettes d'adoption (€)": Math.round(revenue.adoptionRevenue),
        'Recettes totales (€)': Math.round(revenue.totalRevenue),
        'Coûts totaux (€)': Math.round(totalCosts),
        'Résultat net (€)': Math.round(revenue.totalRevenue - totalCosts),
        'Adhérents de base': revenue.baseAdherentCount,
        'Adhérents projetés': revenue.projectedAdherentCount,
      };
    });

    const profitabilityRows = calculateServiceProfitability({
      years,
      startYear,
      services: serviceNames,
      entities,
      tariffs,
      costs,
      scenario,
    }).map((d) => ({
      Année: d.year,
      Service: d.service,
      'Recettes de base (€)': Math.round(d.recettesBase),
      "Recettes d'adoption (€)": Math.round(d.recettesAdoption),
      'Recettes totales (€)': Math.round(d.recettes),
      'Coûts spécifiques (€)': Math.round(d.coutsSpecifiques),
      'Coûts mutualisés alloués (€)': Math.round(d.coutsMutualises),
      'Coûts totaux (€)': Math.round(d.couts),
      'Résultat (€)': Math.round(d.resultat),
    }));

    const scenarioRows = [
      { Paramètre: 'Année de début', Valeur: startYear },
      { Paramètre: 'Année de fin', Valeur: endYear },
      { Paramètre: 'Augmentation tarifs (%/an)', Valeur: scenario.priceIncrease },
      { Paramètre: 'Indexation coûts (%/an)', Valeur: scenario.indexationRate },
      ...serviceNames.map((name) => ({
        Paramètre: `Taux d'adoption ${name} (%)`,
        Valeur: scenario.adoptionRates[name] ?? 0,
      })),
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(summaryRows),
      'Synthèse annuelle'
    );
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(profitabilityRows),
      'Par service'
    );
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(scenarioRows),
      'Paramètres scénario'
    );

    XLSX.writeFile(workbook, `vision_financiere_hsn_${startYear}-${endYear}.xlsx`);
  };

  return (
    <Button variant="outline" onClick={handleExport}>
      <Download className="mr-2 h-4 w-4" />
      Exporter les données
    </Button>
  );
}
