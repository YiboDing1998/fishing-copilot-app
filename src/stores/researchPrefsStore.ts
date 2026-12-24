import { create } from 'zustand';
import { prefs } from '@/storage';

const UNIT_KEY = 'temp-unit';

type ResearchPrefs = {
  tempUnit: 'F' | 'C';
  setTempUnit: (unit: 'F' | 'C') => void;
};

export const useResearchPrefs = create<ResearchPrefs>((set) => ({
  tempUnit: prefs.get(UNIT_KEY) === 'C' ? 'C' : 'F',
  setTempUnit(unit) {
    prefs.set(UNIT_KEY, unit);
    set({ tempUnit: unit });
  },
}));
