'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCostStore } from '@/hooks/use-cost-store';
import { useServiceStore } from '@/hooks/use-service-store';
import type { CostAllocationMode } from '@/lib/projections';

const ALLOCATION_LABELS: Record<CostAllocationMode, string> = {
  equal: 'Parts égales',
  revenue: 'Prorata des recettes',
  population: 'Prorata de la population',
  custom: 'Clé personnalisée (%)',
};

export function GlobalAllocationControl() {
  const { allocation, setAllocation } = useCostStore();
  const { services } = useServiceStore();

  const handleModeChange = (mode: CostAllocationMode) => {
    const customWeights = { ...(allocation.customWeights ?? {}) };
    if (mode === 'custom' && services.length > 0 && Object.keys(customWeights).length === 0) {
      const defaultShare = Math.round(100 / services.length);
      services.forEach((s) => {
        customWeights[s.name] = defaultShare;
      });
    }
    setAllocation({ mode, customWeights });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Label className="text-xs text-muted-foreground whitespace-nowrap">
          Répartition Global :
        </Label>
        <Select
          value={allocation.mode}
          onValueChange={(val) => handleModeChange(val as CostAllocationMode)}
        >
          <SelectTrigger className="h-8 w-[200px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(ALLOCATION_LABELS) as CostAllocationMode[]).map((mode) => (
              <SelectItem key={mode} value={mode}>
                {ALLOCATION_LABELS[mode]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {allocation.mode === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {services.map((service) => (
            <div key={service.name} className="flex items-center gap-1.5 text-xs">
              <span style={{ color: service.color }} className="font-medium">
                {service.name}
              </span>
              <Input
                type="number"
                min={0}
                max={100}
                value={allocation.customWeights?.[service.name] ?? 0}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  setAllocation({
                    mode: 'custom',
                    customWeights: {
                      ...(allocation.customWeights ?? {}),
                      [service.name]: val,
                    },
                  });
                }}
                className="h-7 w-16 text-xs"
              />
              <span className="text-muted-foreground">%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
