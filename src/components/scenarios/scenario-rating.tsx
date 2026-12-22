'use client';

import { useState } from 'react';
import { Plus, Star, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  SCENARIO_STATUS_META,
  type SavedScenario,
  type ScenarioStatus,
} from '@/hooks/use-scenario-store';

type ScenarioRatingProps = {
  scenario: SavedScenario;
  onUpdate: (patch: Partial<Pick<SavedScenario, 'rating' | 'status' | 'notes' | 'tags'>>) => void;
};

export function ScenarioRating({ scenario, onUpdate }: ScenarioRatingProps) {
  const [tagInput, setTagInput] = useState('');

  const handleAddTag = () => {
    const cleaned = tagInput.trim().replace(/^#/, '');
    if (!cleaned || scenario.tags.includes(cleaned)) {
      setTagInput('');
      return;
    }
    onUpdate({ tags: [...scenario.tags, cleaned] });
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    onUpdate({ tags: scenario.tags.filter((t) => t !== tag) });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Évaluation &amp; notes</CardTitle>
        <CardDescription>
          Notez ce scénario, précisez son statut de décision et documentez vos hypothèses.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Note globale</Label>
            <div className="flex items-center gap-1 pt-1">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= scenario.rating;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() =>
                      onUpdate({ rating: scenario.rating === star ? 0 : star })
                    }
                    className="p-0.5 rounded hover:bg-muted transition-colors"
                    title={`${star}/5`}
                    aria-label={`Noter ${star} sur 5`}
                  >
                    <Star
                      className={`h-5 w-5 ${
                        filled
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-muted-foreground/40'
                      }`}
                    />
                  </button>
                );
              })}
              <span className="ml-2 text-xs text-muted-foreground">
                {scenario.rating}/5
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`status-${scenario.id}`}>Statut de décision</Label>
            <Select
              value={scenario.status}
              onValueChange={(val) => onUpdate({ status: val as ScenarioStatus })}
            >
              <SelectTrigger id={`status-${scenario.id}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(SCENARIO_STATUS_META) as ScenarioStatus[]).map(
                  (key) => (
                    <SelectItem key={key} value={key}>
                      {SCENARIO_STATUS_META[key].label}
                    </SelectItem>
                  )
                )}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`tags-${scenario.id}`}>Tags</Label>
          <div className="flex gap-2">
            <Input
              id={`tags-${scenario.id}`}
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="ex: 2026, priorité-SPANC"
              className="text-sm"
            />
            <Button type="button" variant="outline" size="sm" onClick={handleAddTag}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          {scenario.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {scenario.tags.map((tag) => (
                <Badge key={tag} variant="secondary" className="gap-1 pr-1 font-normal">
                  #{tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className="rounded-full hover:bg-muted-foreground/20 p-0.5"
                    aria-label={`Retirer ${tag}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`notes-${scenario.id}`}>Notes &amp; justification</Label>
          <Textarea
            id={`notes-${scenario.id}`}
            value={scenario.notes}
            onChange={(e) => onUpdate({ notes: e.target.value })}
            placeholder="Contraintes politiques, risques identifiés, hypothèses de réunion..."
            rows={4}
          />
        </div>
      </CardContent>
    </Card>
  );
}
