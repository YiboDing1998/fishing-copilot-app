import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { TriangleAlert } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { SheetPage } from '@/components/ui/sheet-page';
import { ErrorView } from '@/components/ui/state-views';
import { watchesApi, type TodayData, type Watch } from '@/services/api/watches';
import { Skin, useTheme, round } from '@/theme';
import { dayLabel } from '@/utils/dates';
import { openLink } from '../plan/Markdown';

/**
 * Following, the sheet over Echo (the web app's #/following): each followed spot with Unfollow, then the Rules:
 * emergency rules naming a followed water and the followed states' rules pages.
 */
export function FollowingScreen() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Watch[] | null>(null);
  const [today, setToday] = useState<TodayData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const [list, data] = await Promise.all([watchesApi.list(), watchesApi.today()]);
      setItems(list);
      setToday(data);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const unfollow = async (id: string) => {
    try {
      await watchesApi.unfollow(id);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };
  const open = (cid: string) => router.push({ pathname: '/spot/[id]', params: { id: cid } });
  return (
    <SheetPage title={t('following.sheetTitle')}>
      {error ? <ErrorView message={error} onRetry={load} /> : null}
      <View style={styles.list}>
        {items?.map((w) => (
          <WatchItem key={w.id} w={w} onOpen={() => open(w.conversation_id)} onUnfollow={() => void unfollow(w.id)} />
        ))}
      </View>
      {items && !items.length ? (
        <AppText tone="secondary" style={styles.hint}>
          {t('following.empty')}
        </AppText>
      ) : null}
      {today ? <Rules data={today} onOpen={open} /> : null}
    </SheetPage>
  );
}

/** A followed spot: named by the recommended spot, then the water, the fish and the plan's date (app.js watchItem). */
function WatchItem({ w, onOpen, onUnfollow }: { w: Watch; onOpen: () => void; onUnfollow: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const water = w.trip.waterbody || w.trip.location || '';
  const day = w.last_date ? dayLabel(w.last_date, { month: 'short', day: 'numeric' }) : '';
  return (
    <View style={[styles.item, { borderColor: Skin.line, backgroundColor: Skin.card }]}>
      <Pressable onPress={onOpen} accessibilityRole="button" style={styles.open}>
        <AppText numberOfLines={1} style={styles.name}>
          {w.primary || water}
        </AppText>
        <AppText numberOfLines={1} tone="secondary" style={styles.meta}>
          {[w.primary ? water : '', w.trip.species, day].filter(Boolean).join(' · ')}
        </AppText>
        {w.stage === 'past' || w.stage === 'after' ? (
          <AppText numberOfLines={2} tone="secondary" style={styles.meta}>
            {t(w.stage === 'past' ? 'following.paused' : 'following.stopped')}
          </AppText>
        ) : null}
      </Pressable>
      <Pressable onPress={onUnfollow} accessibilityRole="button" style={[styles.remove, { borderColor: colors.fieldBorder }]}>
        <AppText tone="secondary" style={styles.removeText}>
          {t('following.unfollow')}
        </AppText>
      </Pressable>
    </View>
  );
}

/** Echo's Rules (echo.js rules()): the followed spots' states only. */
function Rules({ data, onOpen }: { data: TodayData; onOpen: (cid: string) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const rows = [
    ...data.notices.map((n) => ({
      key: `n${n.conversation_id}`,
      title: t('following.noticeTitle', { water: n.water, count: n.count }),
      sub: t('following.noticeSub'),
      go: () => onOpen(n.conversation_id),
    })),
    ...data.rules.map((w) => ({
      key: `s${w.state}`,
      title: w.count != null ? t('following.stateCount', { state: w.state, count: w.count }) : t('following.stateRules', { state: w.state }),
      sub: t('following.agencyPage', { agency: w.agency }),
      go: () => openLink(w.url),
    })),
  ];
  return (
    <View style={styles.rules}>
      <View style={styles.rulesHead}>
        <AppText style={styles.rulesTitle}>{t('following.rules')}</AppText>
        {data.rules.length ? (
          <View style={[styles.metaPill, { backgroundColor: Skin.soft }]}>
            <AppText tone="secondary" style={styles.meta}>
              {data.rules.map((r) => r.state).join(' · ')}
            </AppText>
          </View>
        ) : null}
      </View>
      {rows.length ? (
        rows.map((r) => (
          <Pressable key={r.key} onPress={r.go} accessibilityRole="button" style={[styles.ruleRow, { backgroundColor: Skin.unsureSoft }]}>
            <View style={[styles.ruleIcon, { backgroundColor: Skin.unsureSoft }]}>
              <TriangleAlert size={18} color={Skin.unsureText} />
            </View>
            <View style={styles.flex}>
              <AppText numberOfLines={1} style={styles.name}>
                {r.title}
              </AppText>
              <AppText tone="secondary" style={styles.meta}>
                {r.sub}
              </AppText>
            </View>
            <AppText style={{ color: colors.textSecondary }}>›</AppText>
          </Pressable>
        ))
      ) : (
        <AppText tone="secondary" style={styles.emptyRules}>
          {t('following.rulesEmpty')}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: round(11) },
  open: { flex: 1, minWidth: 0, gap: 2, paddingVertical: 10, paddingHorizontal: 12 },
  name: { fontSize: 14, fontWeight: '600' },
  meta: { fontSize: 12 },
  remove: { marginRight: 10, paddingVertical: 7, paddingHorizontal: 10, borderWidth: 1, borderRadius: round(8) },
  removeText: { fontSize: 12 },
  hint: { fontSize: 11 },
  rules: { marginTop: 18, gap: 4 },
  rulesHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32, marginBottom: 8 },
  rulesTitle: { fontSize: 15, fontWeight: '700' },
  metaPill: { borderRadius: round(999), paddingHorizontal: 8, paddingVertical: 2 },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: round(12), paddingVertical: 10, paddingHorizontal: 12 },
  ruleIcon: { width: 32, height: 32, borderRadius: round(9), alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  emptyRules: { fontSize: 13 },
});
