import type { Tone } from '@/components/ui/badge';
import type { WaterCard } from '@/services/api/map';

/** A water's marker and badge colour: an advisory wins, then the bite score. */
export function waterTone(w: Pick<WaterCard, 'advisory_level' | 'bite_score'>): Tone {
  if (w.advisory_level === 'danger') return 'bad';
  if (w.advisory_level === 'caution') return 'warn';
  if (w.bite_score == null) return 'muted';
  if (w.bite_score >= 70) return 'go';
  if (w.bite_score >= 45) return 'ok';
  return 'muted';
}

export function distanceLabel(m: number | null, unit: 'mi' | 'km'): string | null {
  if (m == null) return null;
  return unit === 'mi' ? `${(m / 1609.34).toFixed(m < 16093 ? 1 : 0)} mi` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}
