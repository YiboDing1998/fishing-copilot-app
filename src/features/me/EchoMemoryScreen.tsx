import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Fish, ListFilter, Plus, Sparkles, Trash2, Wand2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { Sheet } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { ToolButton } from '@/components/ui/tool-button';
import { memoryApi } from '@/services/api/memory';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Spacing, useTheme } from '@/theme';
import { Loaded } from '../settings/Loaded';
import { useEchoMay, useMemory, useMemoryChange, usePersonalize, useSetEchoMay, useSetLearning, useSetPersonalize } from '../settings/queries';

const FACT_MAX = 300;

/**
 * Echo & memory, opened from Me (Jimmy, 2026-12-30: Echo and the AI's settings are not in Settings): what Echo
 * remembers about how I fish (read, add, correct, delete, or forget all of it), whether it learns from chats, what it
 * may do without asking, whether my fishing log tailors my plans, and where its research looks.
 */
export function EchoMemoryScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const memory = useMemory();
  const setLearning = useSetLearning();
  const change = useMemoryChange();
  const may = useEchoMay();
  const setMay = useSetEchoMay();
  const personalize = usePersonalize();
  const setPersonalize = useSetPersonalize();
  const sourcesOn = useResearchPrefs((s) => s.enabled.length);
  const [newFact, setNewFact] = useState('');
  const [editing, setEditing] = useState<{ id: number; fact: string } | null>(null);

  const add = () => {
    const fact = newFact.trim();
    if (!fact) return;
    setNewFact('');
    change.mutate(() => memoryApi.add(fact));
  };
  const saveEdit = () => {
    const fact = editing?.fact.trim();
    if (!editing || !fact) return;
    change.mutate(() => memoryApi.edit(editing.id, fact), { onSuccess: () => setEditing(null) });
  };
  const removeEdited = () => {
    if (!editing) return;
    change.mutate(() => memoryApi.remove(editing.id), { onSuccess: () => setEditing(null) });
  };
  const confirmForget = () =>
    Alert.alert(t('me.echo.forgetTitle'), t('me.echo.forgetText'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('me.echo.forget'), style: 'destructive', onPress: () => change.mutate(memoryApi.forgetAll) },
    ]);

  return (
    <Screen header={<NavHeader title={t('me.echo.title')} />}>
      <AppText tone="secondary">{t('me.echo.note')}</AppText>
      <Loaded query={memory}>
        {(m) => (
          <>
            <RowGroup>
              <RowItem
                icon={<Sparkles size={18} color={colors.text} />}
                title={t('me.echo.learn')}
                subtitle={t('me.echo.learnSub')}
                value={m.enabled}
                onValueChange={(on) => setLearning.mutate(on)}
              />
            </RowGroup>
            <SectionTitle title={t('me.echo.facts')} />
            {m.items.length ? (
              <RowGroup>
                {m.items.map((item) => (
                  <RowItem key={item.id} title={item.fact} onPress={() => setEditing({ id: item.id, fact: item.fact })} />
                ))}
              </RowGroup>
            ) : (
              <AppText variant="small" tone="secondary">
                {t('me.echo.noFacts')}
              </AppText>
            )}
            <View style={styles.add}>
              <TextField
                value={newFact}
                onChangeText={setNewFact}
                placeholder={t('me.echo.addPh')}
                maxLength={FACT_MAX}
                returnKeyType="done"
                onSubmitEditing={add}
              />
              <ToolButton label={t('me.echo.add')} onPress={add}>
                <Plus size={22} color={colors.text} />
              </ToolButton>
            </View>
            {m.items.length ? (
              <RowGroup>
                <RowItem
                  icon={<Trash2 size={18} color={colors.warn} />}
                  tone="warn"
                  title={t('me.echo.forget')}
                  subtitle={t('me.echo.forgetSub')}
                  onPress={confirmForget}
                />
              </RowGroup>
            ) : null}
          </>
        )}
      </Loaded>

      <SectionTitle title={t('me.echo.may')} />
      <Loaded query={may}>
        {(perms) => (
          <RowGroup>
            {(['act', 'spend'] as const).map((key) => (
              <RowItem
                key={key}
                icon={<Wand2 size={18} color={colors.text} />}
                title={t(`me.echo.perm.${key}`)}
                subtitle={t('me.echo.permSub')}
                value={perms[key] === 'auto'}
                onValueChange={(on) => setMay.mutate({ key, mode: on ? 'auto' : 'ask' })}
              />
            ))}
          </RowGroup>
        )}
      </Loaded>
      <RowGroup>
        {personalize.data ? (
          <RowItem
            icon={<Fish size={18} color={colors.text} />}
            title={t('me.echo.personalize')}
            subtitle={t('me.echo.personalizeSub')}
            value={personalize.data.personalize}
            onValueChange={(on) => setPersonalize.mutate(on)}
          />
        ) : null}
        <RowItem
          icon={<ListFilter size={18} color={colors.text} />}
          title={t('sources.title')}
          subtitle={t('sources.summary', { count: sourcesOn })}
          onPress={() => router.push('/sources')}
        />
      </RowGroup>

      <Sheet
        visible={!!editing}
        title={t('me.echo.editTitle')}
        onClose={() => setEditing(null)}
        footer={<Button label={t('common.save')} onPress={saveEdit} loading={change.isPending} disabled={!editing?.fact.trim()} />}
      >
        <TextField
          value={editing?.fact ?? ''}
          onChangeText={(fact) => setEditing((now) => (now ? { ...now, fact } : now))}
          maxLength={FACT_MAX}
          multiline
          accessibilityLabel={t('me.echo.editTitle')}
        />
        <Button variant="danger" label={t('me.echo.remove')} onPress={removeEdited} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  add: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
