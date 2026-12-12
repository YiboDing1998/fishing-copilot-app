import { COLLECTOR_TITLES } from './data/species-art';

/** Collector title from the number of species caught: level 1-8, name, and how many more to the next one. */
export function collectorTitle(owned: number) {
  let i = 0;
  while (i < COLLECTOR_TITLES.length - 1 && owned >= COLLECTOR_TITLES[i + 1].at) i++;
  const next = COLLECTOR_TITLES[i + 1];
  return { level: i + 1, name: COLLECTOR_TITLES[i].name, next: next ? { left: next.at - owned, name: next.name } : null };
}
