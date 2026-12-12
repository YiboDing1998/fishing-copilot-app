import { create } from 'zustand';
import { prefs } from '@/storage';

/**
 * Where research looks for reports. `value` is the sentence the server's research step reads (same strings as
 * the web app); `social` marks the community sources an update can re-read. Official state rules are always checked.
 */
export const SOURCES = [
  { value: 'State agency fishing reports and stocking', key: 'agency' },
  { value: 'Reddit community reports', key: 'reddit', social: 'reddit' },
  { value: 'Local fishing forums', key: 'forums' },
  { value: 'Fishing blogs and guide reports', key: 'blogs' },
  { value: 'YouTube fishing videos', key: 'youtube', social: 'youtube' },
  { value: 'Facebook fishing groups', key: 'facebook', social: 'facebook' },
] as const;
export type SourceKey = (typeof SOURCES)[number]['key'];

// Facebook is off by default, as on the web app (public group posts need a paid reader on the server).
const DEFAULT_ON: SourceKey[] = ['agency', 'reddit', 'forums', 'blogs', 'youtube'];
const STORAGE_KEY = 'research-sources';
const UNIT_KEY = 'temp-unit';

function readSources(): SourceKey[] {
  try {
    const saved: unknown = JSON.parse(prefs.get(STORAGE_KEY) ?? 'null');
    if (Array.isArray(saved)) return SOURCES.map((s) => s.key).filter((k) => saved.includes(k));
  } catch {
    // A damaged value falls back to the defaults below.
  }
  return DEFAULT_ON;
}

type ResearchPrefs = {
  enabled: SourceKey[];
  tempUnit: 'F' | 'C';
  toggle: (key: SourceKey) => void;
  setTempUnit: (unit: 'F' | 'C') => void;
  /** What a research request sends: the source sentences and the community platforms. */
  chosen: () => { sources: string[]; social: string[] };
};

export const useResearchPrefs = create<ResearchPrefs>((set, get) => ({
  enabled: readSources(),
  tempUnit: prefs.get(UNIT_KEY) === 'C' ? 'C' : 'F',
  toggle(key) {
    const now = get().enabled;
    const next = now.includes(key) ? now.filter((k) => k !== key) : [...now, key];
    prefs.set(STORAGE_KEY, JSON.stringify(next));
    set({ enabled: next });
  },
  setTempUnit(unit) {
    prefs.set(UNIT_KEY, unit);
    set({ tempUnit: unit });
  },
  chosen() {
    const on = SOURCES.filter((s) => get().enabled.includes(s.key));
    return {
      sources: on.map((s) => s.value),
      social: on.flatMap((s) => ('social' in s ? [s.social] : [])),
    };
  },
}));
