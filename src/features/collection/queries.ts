import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { collectionApi } from '@/services/api/collection';
import { gearApi, type GearInput } from '@/services/api/gear';
import { skyApi } from '@/services/api/sky';

type GearList = Awaited<ReturnType<typeof gearApi.list>>;

/** Species names come in the app's language (Accept-Language), so cached cards and species are kept per language. */
function useLanguage() {
  return useTranslation().i18n.language;
}

/** The signed-in angler's cards (shown from the phone's cache at once, refreshed behind). */
export function useCollection() {
  const language = useLanguage();
  return useQuery({ queryKey: ['collection', language], queryFn: collectionApi.collection });
}

/** The species catalog for the Log Catch form; it changes only with a server release. */
export function useSpecies() {
  const language = useLanguage();
  return useQuery({ queryKey: ['species', language], queryFn: collectionApi.species, staleTime: 24 * 60 * 60 * 1000 });
}

/**
 * The sky where the angler is, for the pond: asked again every half hour while the pond is open. Simple on purpose:
 * opened after a long while, the pond shows the last sky it knew for the moment the new answer takes, then fades over.
 */
export function useSky() {
  return useQuery({ queryKey: ['sky'], queryFn: skyApi.now, staleTime: 15 * 60 * 1000, refetchInterval: 30 * 60 * 1000 });
}

/** The gear wall: items in wall order and the wall's level. */
export function useGear() {
  return useQuery({ queryKey: ['gear'], queryFn: gearApi.list });
}

/**
 * Shows a new order at once, then saves it; a failed save puts the old order back. `ids` are all wall gear in wall
 * order, or all boats in parking order.
 */
export function useReorderGear() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: gearApi.order,
    onMutate: async (ids: string[]) => {
      await client.cancelQueries({ queryKey: ['gear'] });
      const before = client.getQueryData<GearList>(['gear']);
      if (before) {
        const at = new Map(ids.map((id, i) => [id, i]));
        const sorted = <T extends { id: string }>(list: T[]) =>
          list.every((x) => at.has(x.id)) ? [...list].sort((a, b) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0)) : list;
        client.setQueryData<GearList>(['gear'], { ...before, items: sorted(before.items), boats: sorted(before.boats) });
      }
      return { before };
    },
    onError: (_err, _ids, context) => {
      if (context?.before) client.setQueryData(['gear'], context.before);
    },
    onSuccess: (gear) => client.setQueryData(['gear'], gear),
  });
}

/** Changes one piece of gear (how often it is used); the walls and the list reload after it. */
export function useUpdateGear() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Partial<GearInput>) => gearApi.update(id, body),
    onSuccess: () => client.invalidateQueries({ queryKey: ['gear'] }),
  });
}

/** Removes one piece of gear; the walls and the list reload after it. */
export function useRemoveGear() {
  const client = useQueryClient();
  return useMutation({ mutationFn: gearApi.remove, onSuccess: () => client.invalidateQueries({ queryKey: ['gear'] }) });
}
