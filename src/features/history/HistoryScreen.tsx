import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Pencil, Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { dialog } from '@/components/ui/dialog';
import { Sheet } from '@/components/ui/sheet';
import { SheetPage } from '@/components/ui/sheet-page';
import { TextField } from '@/components/ui/text-field';
import { currentLocale } from '@/i18n';
import { plansApi } from '@/services/api/plans';
import type { ConversationSummary } from '@/services/api/plan-types';
import { Skin, useTheme, round } from '@/theme';

const DAY = 864e5;
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * Plans, the drawer from the left over Echo (the web app's #/history): search, the plans grouped by day, and Rename
 * and Delete on each (restored 12/8; owner: a feature once built must never get lost).
 */
export function HistoryScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<ConversationSummary[] | null>(null);
  const [status, setStatus] = useState('');
  const [renaming, setRenaming] = useState<ConversationSummary | null>(null);
  const [title, setTitle] = useState('');

  const load = useCallback(
    async (q: string) => {
      try {
        const list = await plansApi.list(q);
        setItems(list);
        setStatus(list.length ? '' : q ? t('history.noMatch', { q }) : t('history.empty'));
      } catch (err) {
        setStatus((err as Error).message);
      }
    },
    [t],
  );
  useFocusEffect(
    useCallback(() => {
      void load(query);
      // Reload on focus only; typing is handled by the debounced effect below.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load]),
  );
  useEffect(() => {
    const id = setTimeout(() => void load(query.trim()), 250);
    return () => clearTimeout(id);
  }, [query, load]);

  const group = (updated: number) => {
    const d = dayStart(new Date(updated * 1000));
    const today = dayStart(new Date());
    if (d === today) return t('history.today');
    if (d === today - DAY) return t('history.yesterday');
    if (d > today - 7 * DAY) return t('history.week');
    return t('history.earlier');
  };
  const when = (updated: number) => {
    const d = new Date(updated * 1000);
    const today = dayStart(new Date());
    if (dayStart(d) === today) return `${t('history.today')} · ${d.toLocaleTimeString(currentLocale(), { hour: 'numeric', minute: '2-digit' })}`;
    if (dayStart(d) === today - DAY) return t('history.yesterday');
    return d.toLocaleDateString(currentLocale(), { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const remove = (item: ConversationSummary) =>
    dialog(t('history.deleteAsk'), item.title, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('history.delete'),
        style: 'destructive',
        onPress: () =>
          void plansApi.remove(item.id).then(
            () => setItems((list) => list?.filter((x) => x.id !== item.id) ?? null),
            (err: Error) => setStatus(err.message),
          ),
      },
    ]);
  const rename = async () => {
    const item = renaming;
    const next = title.trim();
    setRenaming(null);
    if (!item || !next || next === item.title) return;
    try {
      await plansApi.rename(item.id, next);
      setItems((list) => list?.map((x) => (x.id === item.id ? { ...x, title: next } : x)) ?? null);
    } catch (err) {
      setStatus((err as Error).message);
    }
  };

  const sections: { name: string; rows: ConversationSummary[] }[] = [];
  (items ?? []).forEach((item) => {
    const name = group(item.updated);
    if (sections[sections.length - 1]?.name !== name) sections.push({ name, rows: [] });
    sections[sections.length - 1].rows.push(item);
  });

  return (
    <SheetPage title={t('history.title')} side="left">
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('history.search')}
        placeholderTextColor={colors.muted}
        autoCorrect={false}
        accessibilityLabel={t('history.search')}
        style={[styles.search, { color: colors.text, backgroundColor: colors.fieldBg, borderColor: colors.fieldBorder }]}
      />
      {sections.map((s) => (
        <View key={s.name}>
          <AppText style={styles.group}>{s.name.toUpperCase()}</AppText>
          <View style={styles.rows}>
            {s.rows.map((item) => (
              <View key={item.id} style={styles.row}>
                <Pressable
                  onPress={() => router.push({ pathname: '/spot/[id]', params: { id: item.id } })}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.item, pressed && { backgroundColor: Skin.soft }]}
                >
                  <AppText numberOfLines={1} style={styles.title}>
                    {item.title}
                  </AppText>
                  <AppText style={styles.when}>{when(item.updated)}</AppText>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setTitle(item.title);
                    setRenaming(item);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('history.rename')}: ${item.title}`}
                  style={styles.icon}
                >
                  <Pencil size={18} color={Skin.grey} />
                </Pressable>
                <Pressable
                  onPress={() => remove(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('history.delete')}: ${item.title}`}
                  style={styles.icon}
                >
                  <Trash2 size={18} color={Skin.grey} />
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      ))}
      {status ? (
        <AppText tone="secondary" style={styles.status}>
          {status}
        </AppText>
      ) : null}
      <Sheet
        visible={!!renaming}
        title={t('history.renameTitle')}
        onClose={() => setRenaming(null)}
        footer={<Button label={t('history.save')} onPress={() => void rename()} />}
      >
        <TextField value={title} onChangeText={setTitle} autoFocus maxLength={120} onSubmitEditing={() => void rename()} />
      </Sheet>
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  search: { borderWidth: 1, borderRadius: round(10), height: 49, paddingHorizontal: 12, fontSize: 16, marginBottom: 14 },
  group: { marginTop: 22, marginBottom: 6, fontSize: 11, lineHeight: 17, fontWeight: '700', letterSpacing: 1.6, color: Skin.grey },
  rows: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  item: { flex: 1, minWidth: 0, gap: 3, paddingVertical: 13, paddingHorizontal: 15, borderRadius: round(10) },
  title: { fontSize: 14.5, fontWeight: '600', lineHeight: 20, color: Skin.ink },
  when: { fontSize: 11.5, lineHeight: 16, color: Skin.grey },
  icon: { width: 40, height: 40, borderRadius: round(10), alignItems: 'center', justifyContent: 'center' },
  status: { marginTop: 14, fontSize: 13 },
});
