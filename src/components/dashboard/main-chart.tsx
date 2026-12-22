"use client";

import { useMemo } from "react";
import { ComposedChart, Bar, Line, CartesianGrid, XAxis, YAxis } from "recharts";
import { Info } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChartContainer,
  ChartTooltip,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { useScenarioStore } from "@/hooks/use-scenario-store";
import { useChartFilterStore } from "@/hooks/use-chart-filter-store";
import { useServiceStore } from "@/hooks/use-service-store";
import { useEntityStore } from "@/hooks/use-entity-store";
import { useTariffStore } from "@/hooks/use-tariff-store";
import { useCostStore } from "@/hooks/use-cost-store";
import {
  ALL_SERVICES_LABEL,
  calculateAnnualCosts,
  calculateAnnualServiceRevenue,
  getProjectionYears,
  hexToRgba,
  toSafeCssKey,
} from "@/lib/projections";

const CustomTooltipContent = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="rounded-lg border bg-background p-2.5 text-sm shadow-sm">
        <div className="grid gap-1.5">
          <p className="font-medium">{label}</p>
          <div className="grid gap-1">
            {payload.map(
              (pld: any) =>
                pld.value > 0 && (
                  <div key={pld.dataKey} className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: pld.color }}
                      />
                      <span>{pld.name}</span>
                    </div>
                    <span className="font-medium text-right">
                      €{pld.value.toLocaleString("fr-FR")}k
                    </span>
                  </div>
                )
            )}
          </div>
          <div className="my-1 border-t border-border" />
          <div className="flex items-center justify-between gap-4">
            <span className="text-muted-foreground">Adhérents de base</span>
            <span className="font-medium">{data.baseAdherents}</span>
          </div>
          {data.projectedAdherents > 0 && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Adhérents projetés</span>
              <span className="font-medium">{data.projectedAdherents}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
};

export function MainChart() {
  const { scenario, startYear, endYear } = useScenarioStore();
  const { selectedService, setSelectedService } = useChartFilterStore();
  const { services: serviceDefinitions } = useServiceStore();
  const { entities } = useEntityStore();
  const { tariffs } = useTariffStore();
  const { costs } = useCostStore();

  const serviceNames = useMemo(
    () => serviceDefinitions.map((s) => s.name),
    [serviceDefinitions]
  );
  const servicesForFilter = useMemo(
    () => [ALL_SERVICES_LABEL, ...serviceNames],
    [serviceNames]
  );

  const years = useMemo(
    () => getProjectionYears(startYear, endYear),
    [startYear, endYear]
  );

  const isAllServicesView = selectedService === ALL_SERVICES_LABEL;

  const chartConfig = useMemo<ChartConfig>(() => {
    const config: ChartConfig = {
      cost: { label: "Coûts opérationnels", color: "hsl(var(--chart-4))" },
    };

    if (isAllServicesView) {
      serviceDefinitions.forEach((service) => {
        config[toSafeCssKey(service.name)] = {
          label: service.name,
          color: service.color,
        };
      });
    } else {
      const serviceDef = serviceDefinitions.find((s) => s.name === selectedService);
      const color = serviceDef ? serviceDef.color : "hsl(var(--chart-1))";
      config.baseRevenue = {
        label: "Revenu de base",
        color: color.startsWith("#") ? hexToRgba(color, 0.55) : color,
      };
      config.adoptionRevenue = {
        label: "Revenu d'adoption",
        color,
      };
    }

    return config;
  }, [selectedService, serviceDefinitions, isAllServicesView]);

  const chartData = useMemo(() => {
    return years.map((year) => {
      const dataPoint: Record<string, number> = { year };

      const yearTotalCost = calculateAnnualCosts({
        year,
        startYear,
        costs,
        serviceFilter: selectedService,
        indexationRate: scenario.indexationRate,
      });
      dataPoint.cost = Math.round(yearTotalCost / 1000);

      const baseAdherentSet = new Set<string>();

      if (isAllServicesView) {
        let projectedAdherents = 0;
        serviceNames.forEach((service) => {
          const rev = calculateAnnualServiceRevenue({
            year,
            startYear,
            service,
            entities,
            tariffs,
            scenario,
          });
          rev.baseAdherentIds.forEach((id) => baseAdherentSet.add(id));
          projectedAdherents += rev.projectedAdherentCount;
          dataPoint[toSafeCssKey(service)] = Math.round(rev.totalRevenue / 1000);
        });
        dataPoint.projectedAdherents = Math.round(projectedAdherents);
      } else {
        const rev = calculateAnnualServiceRevenue({
          year,
          startYear,
          service: selectedService,
          entities,
          tariffs,
          scenario,
        });
        rev.baseAdherentIds.forEach((id) => baseAdherentSet.add(id));
        dataPoint.projectedAdherents = Math.round(rev.projectedAdherentCount);
        dataPoint.baseRevenue = Math.round(rev.baseRevenue / 1000);
        dataPoint.adoptionRevenue = Math.round(rev.adoptionRevenue / 1000);
      }

      dataPoint.baseAdherents = baseAdherentSet.size;
      return dataPoint;
    });
  }, [scenario, selectedService, costs, years, startYear, isAllServicesView, entities, tariffs, serviceNames]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Projections globales</CardTitle>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-5 w-5">
                  <Info className="h-4 w-4 text-muted-foreground" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" align="start" className="max-w-xs text-sm">
                <div className="space-y-3 p-2 font-normal">
                  <h4 className="font-bold">Méthodes de Calcul</h4>
                  <div>
                    <h5 className="font-semibold" style={{ color: "hsl(var(--primary))" }}>
                      Revenus
                    </h5>
                    <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                      <li>
                        <span className="font-medium text-foreground">Base :</span> Somme des tarifs des adhérents actifs pour l&apos;année.
                      </li>
                      <li>
                        <span className="font-medium text-foreground">Adoption :</span> Somme des tarifs des inactifs multipliée par le taux d&apos;adoption du service.
                      </li>
                      <li className="text-xs italic pt-1">
                        Le total est ajusté par le taux d&apos;augmentation des tarifs.
                      </li>
                    </ul>
                  </div>
                  <div>
                    <h5 className="font-semibold" style={{ color: "hsl(var(--chart-4))" }}>
                      Coûts
                    </h5>
                    <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                      <li>
                        <span className="font-medium text-foreground">Fixes/Variables :</span> Coût de base ajusté par le taux d&apos;indexation annuel.
                      </li>
                      <li>
                        <span className="font-medium text-foreground">Amortissements :</span> Coûts &laquo; À amortir &raquo; répartis sur leur durée (non indexés).
                      </li>
                    </ul>
                  </div>
                </div>
              </TooltipContent>
            </Tooltip>
          </div>
          <CardDescription>
            Prévisions de revenus et coûts {startYear} - {endYear} (en milliers d&apos;€)
          </CardDescription>
        </div>
        <div className="w-full max-w-[200px]">
          <Select value={selectedService} onValueChange={setSelectedService}>
            <SelectTrigger>
              <SelectValue placeholder="Filtrer par service" />
            </SelectTrigger>
            <SelectContent>
              {servicesForFilter.map((service) => (
                <SelectItem key={service} value={service}>
                  {service}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <ComposedChart accessibilityLayer data={chartData}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="year"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              tickFormatter={(value) => value.toString()}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              tickFormatter={(value) => `€${value}k`}
            />
            <ChartTooltip content={<CustomTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />

            {serviceNames.map((service) => {
              const safeKey = toSafeCssKey(service);
              return (
                <Bar
                  key={service}
                  dataKey={safeKey}
                  fill={`var(--color-${safeKey})`}
                  stackId="revenue"
                  name={service}
                  hide={!isAllServicesView}
                />
              );
            })}

            <Bar
              dataKey="baseRevenue"
              fill="var(--color-baseRevenue)"
              stackId="revenue"
              name="Revenu de base"
              hide={isAllServicesView}
            />
            <Bar
              dataKey="adoptionRevenue"
              fill="var(--color-adoptionRevenue)"
              radius={[4, 4, 0, 0]}
              stackId="revenue"
              name="Revenu d'adoption"
              hide={isAllServicesView}
            />

            <Line
              type="monotone"
              dataKey="cost"
              stroke="var(--color-cost)"
              strokeWidth={2}
              dot={{ r: 4 }}
              name="Coûts opérationnels"
            />
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
