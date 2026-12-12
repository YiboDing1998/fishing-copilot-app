import type { NewCatch, Species } from '@/services/api/collection';

export type CatchForm = {
  speciesCode: string;
  /** YYYY-MM-DD, local calendar day. */
  day: string;
  lengthIn: string;
  weightLb: string;
  water: string;
  bait: string;
  notes: string;
  released: boolean | null;
};

const CM_PER_IN = 2.54;
const G_PER_LB = 453.592;

/** A typed number, or null when empty; NaN when it is not a number (shown as an error). */
function parse(value: string): number | null {
  const v = value.trim().replace(',', '.');
  if (!v) return null;
  return /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN;
}

/**
 * The form in US units (inches, pounds) → the server's body (cm, grams), or the key of the first error.
 * Checked once here so the server's 400s are the exception: species required, sizes positive and under the
 * species' maximum, no future time.
 */
export function buildCatch(form: CatchForm, species: Species | undefined, now = new Date()): { body: NewCatch } | { error: string } {
  if (!species) return { error: 'logCatch.errSpecies' };
  const lengthIn = parse(form.lengthIn);
  const weightLb = parse(form.weightLb);
  if (Number.isNaN(lengthIn) || (lengthIn !== null && lengthIn <= 0)) return { error: 'logCatch.errLength' };
  if (Number.isNaN(weightLb) || (weightLb !== null && weightLb <= 0)) return { error: 'logCatch.errWeight' };
  const lengthCm = lengthIn === null ? null : Math.round(lengthIn * CM_PER_IN * 10) / 10;
  if (lengthCm !== null && lengthCm > species.max_length_cm) return { error: 'logCatch.errTooLong' };
  // A catch on an earlier day is stored at noon that day; today's at the current time.
  const [y, m, d] = form.day.split('-').map(Number);
  const isToday = y === now.getFullYear() && m === now.getMonth() + 1 && d === now.getDate();
  const caught = isToday ? now : new Date(y, m - 1, d, 12, 0, 0);
  if (Number.isNaN(caught.getTime()) || caught.getTime() > now.getTime() + 60_000) return { error: 'logCatch.errDate' };
  const text = (v: string) => v.trim().replace(/\s+/g, ' ') || null;
  return {
    body: {
      species_code: species.code,
      caught_at: caught.toISOString(),
      length_cm: lengthCm,
      weight_g: weightLb === null ? null : Math.round(weightLb * G_PER_LB),
      water: text(form.water),
      bait: text(form.bait),
      notes: text(form.notes),
      released: form.released,
    },
  };
}

export const cmToIn = (cm: number) => Math.round((cm / CM_PER_IN) * 10) / 10;
export const gToLb = (g: number) => Math.round((g / G_PER_LB) * 10) / 10;
