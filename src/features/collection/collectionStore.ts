import { create } from 'zustand';
import { collectionApi, type Collection, type Species } from '@/services/api/collection';
import { gearApi, type GearItem, type GearWall } from '@/services/api/gear';

type CollectionStore = {
  collection: Collection | null;
  species: Species[];
  gear: GearItem[];
  wall: GearWall | null;
  error: string | null;
  /** Loads cards, the species list and the gear wall together (the Me page shows all three). */
  load: () => Promise<void>;
  loadGear: () => Promise<void>;
  /** Shows the new wall order at once, then saves it (a failed save reloads the saved order and throws). */
  reorderGear: (ids: string[]) => Promise<void>;
  loadCards: () => Promise<void>;
  clear: () => void;
};

/**
 * The signed-in angler's cards and gear. Cleared on sign-out (see authStore) so another account never
 * sees them. Species names come in the current language, so a language switch reloads.
 */
export const useCollectionStore = create<CollectionStore>((set) => ({
  collection: null,
  species: [],
  gear: [],
  wall: null,
  error: null,
  async load() {
    try {
      const [collection, species, gear] = await Promise.all([collectionApi.collection(), collectionApi.species(), gearApi.list()]);
      set({ collection, species, gear: gear.items, wall: gear.wall, error: null });
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },
  async loadGear() {
    const gear = await gearApi.list();
    set({ gear: gear.items, wall: gear.wall });
  },
  async reorderGear(ids) {
    const at = new Map(ids.map((id, i) => [id, i]));
    set((s) => ({ gear: [...s.gear].sort((a, b) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0)) }));
    try {
      const gear = await gearApi.order(ids);
      set({ gear: gear.items, wall: gear.wall });
    } catch (err) {
      const gear = await gearApi.list().catch(() => null);
      if (gear) set({ gear: gear.items, wall: gear.wall });
      throw err;
    }
  },
  async loadCards() {
    set({ collection: await collectionApi.collection() });
  },
  clear() {
    set({ collection: null, species: [], gear: [], wall: null, error: null });
  },
}));
