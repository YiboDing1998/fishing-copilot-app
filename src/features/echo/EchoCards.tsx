import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { logFromPlan } from '../log/from-plan';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { currentLanguage } from '@/i18n';
import type { PendingAction, Reminder } from '@/services/api/echo';
import type { DigestSpot, Job, SeasonPhase } from '@/services/api/plan-types';
import { Radius, Spacing, useTheme, withAlpha } from '@/theme';
import { EchoAvatar } from './EchoAvatar';

export const PHASE_COLOR: Record<SeasonPhase, string> = {
  early: '#8cc8ff',
  peak: '#b5ea79',
  late: '#f3d89a',
  closed: '#f0997b',
  off_season: '#9aa9a3',
  unknown: '#5f7a72',
};

/** One message from Echo: its mark, name and time, then the content. */
export function EchoSaid({ at, children }: { at?: number; children: React.ReactNode }) {
  const { colors } = useTheme();
  const time = at
    ? new Date(at * 1000).toLocaleString(currentLanguage() === 'zh' ? 'zh-CN' : 'en-US', {
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';
  return (
    <View style={styles.said}>
      <View style={styles.saidHead}>
        <EchoAvatar size={22} />
        <AppText variant="caption" style={{ color: colors.textSecondary }}>
          <AppText variant="caption" style={styles.saidName}>
            Echo
          </AppText>
          {time ? `  ${time}` : ''}
        </AppText>
      </View>
      {children}
    </View>
  );
}

export function EchoCard({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="h3">{title}</AppText>
      {text ? <AppText tone="secondary">{text}</AppText> : null}
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

/** The daily briefing: a headline, then one row per followed spot with its season stage; a row opens the spot's plan. */
export function DigestView({ job }: { job: Job }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const d = job.state.digest ?? {};
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="tiny" tone="accent">
        {t('echo.briefing', { date: d.date ?? '' })}
      </AppText>
      {d.headline ? <AppText variant="h3">{d.headline}</AppText> : null}
      <View>
        {(d.spots ?? []).map((r: DigestSpot, i) => (
          <Pressable
            key={r.conversation_id + r.species}
            onPress={() => router.push({ pathname: '/spot/[id]', params: { id: r.conversation_id } })}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.digestRow,
              i ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider } : null,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.digestText}>
              <View style={styles.digestTop}>
                <AppText variant="body" style={styles.shrink}>
                  {r.water} · {r.species}
                </AppText>
                {r.phase && r.phase !== 'unknown' ? (
                  <View style={[styles.phase, { backgroundColor: withAlpha(PHASE_COLOR[r.phase], 0.18) }]}>
                    <View style={[styles.phaseDot, { backgroundColor: PHASE_COLOR[r.phase] }]} />
                    <AppText variant="tiny">{(r.phase_changed ? t('echo.now') : '') + t(`echo.phase.${r.phase}`)}</AppText>
                  </View>
                ) : null}
              </View>
              {r.line ? <AppText tone="secondary">{r.line}</AppText> : null}
            </View>
            <ChevronRight size={18} color={colors.textSecondary} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function PendingCard({ action, onApprove, onDismiss }: { action: PendingAction; onApprove: () => void; onDismiss: () => void }) {
  const { t } = useTranslation();
  return (
    <EchoCard title={t('echo.waiting')} text={action.label || action.tool}>
      <Button small label={t('echo.approve')} onPress={onApprove} />
      <Button small variant="secondary" label={t('echo.dismiss')} onPress={onDismiss} />
    </EchoCard>
  );
}

/** A reminder: license dates, the night before a trip, after it (then: go over the day). */
export function ReminderCard({
  item,
  onDone,
  onLookBack,
  onOpenLink,
}: {
  item: Reminder;
  onDone: () => void;
  onLookBack: (cid: string) => void;
  onOpenLink: (url: string) => void;
}) {
  const { t } = useTranslation();
  const words = item.text[currentLanguage()] ?? item.text.en ?? item.text.zh ?? {};
  const cid = (item.url ?? '').match(/^\/#\/(?:c|post|today)\/(.+)$/)?.[1] ?? '';
  const after = /:after$/.test(item.key ?? '');
  return (
    <EchoCard title={words.title ?? ''} text={words.body}>
      {after && cid ? <Button small label={t('echo.logCatch')} onPress={() => void logFromPlan(cid)} /> : null}
      {after && cid ? <Button small variant="secondary" label={t('echo.lookBack')} onPress={() => onLookBack(cid)} /> : null}
      {!after && cid ? (
        <Button small variant="secondary" label={t('echo.openConversation')} onPress={() => router.push({ pathname: '/spot/[id]', params: { id: cid } })} />
      ) : null}
      {/^https?:/.test(item.url ?? '') ? <Button small label={t('echo.openLink')} onPress={() => onOpenLink(item.url as string)} /> : null}
      <Button small variant="secondary" label={t('echo.gotIt')} onPress={onDone} />
    </EchoCard>
  );
}

const styles = StyleSheet.create({
  said: { gap: Spacing.sm },
  saidHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  saidName: { fontWeight: '700' },
  card: { borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.md, gap: Spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: 4 },
  digestRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 12 },
  digestText: { flex: 1, gap: 4 },
  digestTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  phase: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: Radius.full, paddingHorizontal: 8, paddingVertical: 3 },
  phaseDot: { width: 6, height: 6, borderRadius: 3 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.7 },
});
