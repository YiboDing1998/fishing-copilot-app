import { Alert } from 'react-native';
import { hashKey, useMutation, useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
import i18n from '@/i18n';
import { echoApi, type Permissions, type ReminderKind, type ReminderPrefs } from '@/services/api/echo';
import { memoryApi, type MemoryState } from '@/services/api/memory';
import { messagesApi, type DmFrom } from '@/services/api/messages';
import { peopleApi } from '@/services/api/people';
import { postsApi } from '@/services/api/posts';

const REMINDERS: QueryKey = ['reminders', 'prefs'];
const DM_SETTING: QueryKey = ['messages', 'settings'];
const POST_SETTINGS: QueryKey = ['posts', 'settings'];
const ECHO_MAY: QueryKey = ['echo', 'permissions'];
const MEMORY: QueryKey = ['memory'];
const BLOCKED: QueryKey = ['people', 'blocked'];

/**
 * A setting kept on the server: the row shows the new value at once (`guess`), takes what the server answers, and goes
 * back with the server's sentence if it was refused or the network is down.
 *
 * Two switches of one page flipped in a row are two requests, and each answer is the whole record as the server had
 * it then; they can come back in either order. So an answer (or a step back) is shown only when no other change to
 * the record is still on its way, and after the last one the record is read from the server again. The step back
 * goes to what the server is known to hold (`runs`), not to what the row showed before: that already held the
 * guesses of the changes before it, which may have failed too.
 * Apart from the hook so a test can run two changes against each other.
 */
export function settingMutation<T, V>(queryClient: QueryClient, key: QueryKey, save: (value: V) => Promise<T>, guess: (now: T, value: V) => T) {
  const id = hashKey(key);
  // A change still counts as on its way while its own callbacks run.
  const last = () => queryClient.isMutating({ mutationKey: key }) === 1;
  return {
    mutationKey: key,
    mutationFn: save,
    onMutate: async (value: V) => {
      if (!runs.has(id)) runs.set(id, queryClient.getQueryData<T>(key));
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<T>(key);
      if (before !== undefined) queryClient.setQueryData<T>(key, guess(before, value));
    },
    onError: (err: Error) => {
      if (last()) queryClient.setQueryData(key, runs.get(id));
      Alert.alert(i18n.t('common.error'), err.message);
    },
    onSuccess: (saved: T) => {
      runs.set(id, saved);
      if (last()) queryClient.setQueryData<T>(key, saved);
    },
    onSettled: () => {
      if (!last()) return;
      runs.delete(id);
      void queryClient.invalidateQueries({ queryKey: key });
    },
  };
}
/**
 * While changes to a record are on their way: what the server is known to hold, by the record's key. That is the
 * record as it was before the first of them, then each answer. Forgotten when the last change has ended.
 */
const runs = new Map<string, unknown>();
function useSetting<T, V>(key: QueryKey, save: (value: V) => Promise<T>, guess: (now: T, value: V) => T) {
  return useMutation<T, Error, V>(settingMutation(useQueryClient(), key, save, guess));
}

/** Which reminders are on, and the rough location the server keeps for them. */
export function useReminderPrefs() {
  return useQuery({ queryKey: REMINDERS, queryFn: echoApi.reminderPrefs });
}
export function useSetReminder() {
  return useSetting<ReminderPrefs, Partial<Record<ReminderKind, boolean>>>(
    REMINDERS,
    (prefs) => echoApi.setReminderPrefs({ prefs }),
    (now, prefs) => ({ ...now, prefs: { ...now.prefs, ...prefs } }),
  );
}
/** Off forgets the rough location on the server; on sends it again (see PrivacyScreen). */
export function useForgetLocation() {
  return useSetting<ReminderPrefs, void>(
    REMINDERS,
    () => echoApi.setReminderPrefs({ forget_location: true }),
    (now) => ({ ...now, location: null }),
  );
}

/** Who may start a conversation with me. */
export function useDmFrom() {
  return useQuery({ queryKey: DM_SETTING, queryFn: messagesApi.from });
}
export function useSetDmFrom() {
  return useSetting<DmFrom, DmFrom>(DM_SETTING, messagesApi.setFrom, (_now, from) => from);
}

/** Whether plans are tailored with my own fishing log. */
export function usePersonalize() {
  return useQuery({ queryKey: POST_SETTINGS, queryFn: postsApi.settings });
}
export function useSetPersonalize() {
  return useSetting<{ personalize: boolean }, boolean>(POST_SETTINGS, postsApi.setPersonalize, (_now, personalize) => ({ personalize }));
}

/** What Echo may do without asking first. */
export function useEchoMay() {
  return useQuery({ queryKey: ECHO_MAY, queryFn: async () => (await echoApi.state()).permissions });
}
export function useSetEchoMay() {
  return useSetting<Permissions, { key: keyof Permissions; mode: 'auto' | 'ask' }>(
    ECHO_MAY,
    async ({ key, mode }) => (await echoApi.setPermission(key, mode)).permissions,
    (now, { key, mode }) => ({ ...now, [key]: mode }),
  );
}

/** "About you": what Echo remembers, and whether it learns from chats. */
export function useMemory() {
  return useQuery({ queryKey: MEMORY, queryFn: memoryApi.list });
}
export function useSetLearning() {
  return useSetting<MemoryState, boolean>(MEMORY, memoryApi.setEnabled, (now, enabled) => ({ ...now, enabled }));
}
/**
 * Add, edit, remove or forget everything: the server answers with the whole list, which replaces the cached one. A
 * load of the list still on its way (Me asks again each time it opens) was asked before the change and is dropped,
 * or it would bring the removed memory back.
 */
export function useMemoryChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (change: () => Promise<MemoryState>) => change(),
    onSuccess: async (saved) => {
      await queryClient.cancelQueries({ queryKey: MEMORY });
      queryClient.setQueryData<MemoryState>(MEMORY, saved);
    },
    onError: (err: Error) => Alert.alert(i18n.t('common.error'), err.message),
  });
}

/** People I blocked. Unblocking brings their posts back, so the feeds load again. */
export function useBlocked() {
  return useQuery({ queryKey: BLOCKED, queryFn: peopleApi.blocked });
}
export function useUnblock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: peopleApi.unblock,
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: BLOCKED }), queryClient.invalidateQueries({ queryKey: ['posts'] })]),
    onError: (err: Error) => Alert.alert(i18n.t('common.error'), err.message),
  });
}
