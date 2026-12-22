'use client';

import * as React from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  Legend,
  ReferenceLine,
  Cell,
} from 'recharts';
import * as XLSX from 'xlsx';
import { Download, Info } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChartContainer } from '@/components/ui/chart';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

import { useScenarioStore } from '@/hooks/use-scenario-store';
import { useServiceStore } from '@/hooks/use-service-store';
import { useEntityStore } from '@/hooks/use-entity-store';
import { useTariffStore } from '@/hooks/use-tariff-store';
import { useCostStore } from '@/hooks/use-cost-store';
import { calculateServiceProfitability, getProjectionYears } from '@/lib/projections';
import { GlobalAllocationControl } from '@/components/dashboard/global-allocation-control';

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="p-2 text-sm bg-background border rounded-lg shadow-lg">
        <p className="font-bold mb-2">{label}</p>
        {payload.map((pld: any) => (
          <div key={pld.dataKey} style={{ color: pld.color || pld.fill }} className="flex justify-between gap-4">
            <span>{pld.name}:</span>
            <span className="font-medium">
              {pld.value.toLocaleString('fr-FR', {
                style: 'currency',
                currency: 'EUR',
                minimumFractionDigits: 0,
              })}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

export function ProfitabilityProjection() {
  const { scenario, startYear, endYear } = useScenarioStore();
  const { services: serviceDefinitions } = useServiceStore();
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs, allocation } = useCostStore();

  const [selectedYear, setSelectedYear] = React.useState<number>(startYear);
  const [activeTab, setActiveTab] = React.useState('synthesis');

  const allServices = React.useMemo(() => serviceDefinitions.map((s) => s.name), [serviceDefinitions]);
  const serviceColorMap = React.useMemo(
    () =>
      serviceDefinitions.reduce((acc, service) => {
        acc[service.name] = service.color;
        return acc;
      }, {} as Record<string, string>),
    [serviceDefinitions]
  );

  React.useEffect(() => {
    if (selectedYear < startYear || selectedYear > endYear) {
      setSelectedYear(startYear);
    }
  }, [startYear, endYear, selectedYear]);

  const years = React.useMemo(() => getProjectionYears(startYear, endYear), [startYear, endYear]);

  const profitabilityData = React.useMemo(
    () =>
      calculateServiceProfitability({
        years,
        startYear,
        services: allServices,
        entities,
        tariffs,
        costs,
        scenario,
        allocation,
      }),
    [scenario, entities, costs, tariffs, startYear, years, allServices, allocation]
  );

  const synthesisChartData = React.useMemo(
    () => profitabilityData.filter((d) => d.year === selectedYear),
    [profitabilityData, selectedYear]
  );

  const evolutionChartData = React.useMemo(() => {
    return years.map((year) => {
      const yearData: Record<string, number> = { year };
      profitabilityData
        .filter((d) => d.year === year)
        .forEach((d) => {
          yearData[d.service] = d.resultat;
        });
      return yearData;
    });
  }, [profitabilityData, years]);

  const handleExport = () => {
    const dataForExport = profitabilityData.map((d) => ({
      Année: d.year,
      Service: d.service,
      'Recettes de base (€)': d.recettesBase,
      "Recettes d'adoption (€)": d.recettesAdoption,
      'Recettes totales (€)': d.recettes,
      'Coûts spécifiques (€)': d.coutsSpecifiques,
      'Coûts mutualisés alloués (€)': d.coutsMutualises,
      'Coûts totaux (€)': d.couts,
      'Résultat (€)': d.resultat,
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataForExport);
    worksheet['!cols'] = [
      { wch: 8 },
      { wch: 15 },
      { wch: 20 },
      { wch: 22 },
      { wch: 20 },
      { wch: 20 },
      { wch: 28 },
      { wch: 20 },
      { wch: 20 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Rentabilité détaillée');
    XLSX.writeFile(workbook, `analyse_rentabilite_detaillee_${startYear}-${endYear}.xlsx`);
  };

  return (
    <Card>
      <CardHeader className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Analyse de Rentabilité par Service</CardTitle>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-5 w-5">
                  <Info className="h-4 w-4 text-muted-foreground" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" align="start" className="max-w-xs text-sm">
                <div className="space-y-3 p-2 font-normal">
                  <h4 className="font-bold">Méthodes de Calcul</h4>
                  <p className="text-muted-foreground">
                    Chaque service est analysé individuellement. Le résultat est la différence entre les recettes générées et les coûts imputés.
                  </p>
                  <div>
                    <h5 className="font-semibold text-primary">Recettes</h5>
                    <p className="text-xs text-muted-foreground">
                      Inclut les revenus des adhérents existants et les revenus additionnels projetés par les nouvelles adhésions, ajustés par le taux d&apos;augmentation des tarifs.
                    </p>
                  </div>
                  <div>
                    <h5 className="font-semibold" style={{ color: 'hsl(var(--chart-4))' }}>
                      Coûts
                    </h5>
                    <p className="text-xs text-muted-foreground">
                      Comprend les coûts directs du service plus une part des coûts mutualisés (onglet &laquo; Global &raquo;), avec indexation des coûts fixes/variables et respect des périodes d&apos;amortissement.
                    </p>
                  </div>
                </div>
              </TooltipContent>
            </Tooltip>
          </div>
          <CardDescription>Visualisez la performance financière de chaque service.</CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={handleExport}>
          <Download className="mr-2 h-4 w-4" />
          Exporter (XLSX)
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <GlobalAllocationControl />
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2 md:w-[400px]">
            <TabsTrigger value="synthesis">Synthèse Annuelle</TabsTrigger>
            <TabsTrigger value="evolution">Évolution Temporelle</TabsTrigger>
          </TabsList>
          <TabsContent value="synthesis" className="mt-4">
            <div className="flex flex-col sm:flex-row gap-4 mb-6 items-center">
              <Label>Année de la synthèse</Label>
              <Select value={String(selectedYear)} onValueChange={(val) => setSelectedYear(Number(val))}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Choisir une année" />
                </SelectTrigger>
                <SelectContent>
                  {years.map((year) => (
                    <SelectItem key={year} value={String(year)}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <ChartContainer config={{}} className="h-[400px] w-full">
              <BarChart data={synthesisChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="service" />
                <YAxis tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`} />
                <RechartsTooltip content={<CustomTooltip />} />
                <Legend />
                <ReferenceLine y={0} stroke="#666" strokeDasharray="3 3" />
                <Bar dataKey="recettes" name="Recettes" fill="hsl(var(--primary))" fillOpacity={0.6} radius={[4, 4, 0, 0]}>
                  {synthesisChartData.map((entry, index) => (
                    <Cell key={`cell-recettes-${index}`} fill={serviceColorMap[entry.service]} fillOpacity={0.6} />
                  ))}
                </Bar>
                <Bar dataKey="couts" name="Coûts" fill="hsl(var(--chart-4))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resultat" name="Résultat" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]}>
                  {synthesisChartData.map((entry, index) => (
                    <Cell key={`cell-resultat-${index}`} fill={serviceColorMap[entry.service]} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </TabsContent>
          <TabsContent value="evolution" className="mt-4">
            <ChartContainer config={{}} className="h-[400px] w-full">
              <LineChart data={evolutionChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="year" />
                <YAxis tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`} />
                <RechartsTooltip content={<CustomTooltip />} />
                <Legend />
                <ReferenceLine y={0} stroke="#666" strokeDasharray="3 3" />
                {allServices.map((service) => (
                  <Line
                    key={service}
                    type="monotone"
                    dataKey={service}
                    name={`Résultat ${service}`}
                    stroke={serviceColorMap[service]}
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                ))}
              </LineChart>
            </ChartContainer>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
