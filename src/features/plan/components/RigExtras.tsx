import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { serverUrl } from '@/services/api/client';
import type { RigState, RigTask } from '@/services/api/plan-types';
import { plansApi } from '@/services/api/plans';
import { Radius, Skin, Spacing, useTheme, round } from '@/theme';
import { openLink } from '../Markdown';
import { DASH } from './bits';

/** A task older than this is taken as interrupted (the server restarted), as the web app does. */
const STALE_MS = 20 * 60 * 1000;
const POLL_MS = 3000;
const running = (task?: RigTask) => task?.status === 'running' && (!task.started || Date.now() - task.started * 1000 < STALE_MS);
const CHECKS = ['one_continuous_line', 'nothing_detached', 'no_extra_parts', 'inset_consistent', 'labels_ok'];

/**
 * Gear photos and the rig picture (the web app's rig.js): real products for each numbered part, and a drawn picture of
 * the assembled rig that is checked part by part. Paid on the server, so it runs only when the angler presses a button;
 * the angler is the final check (Looks right, or Fix with my notes).
 */
export function RigExtras({ jobId, initial }: { jobId: string; initial: RigState }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [rig, setRig] = useState<RigState>(initial);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const busy = running(rig.products) || running(rig.image);

  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => {
      plansApi.job(jobId).then(
        (j) => setRig(j.state.rig ?? {}),
        () => undefined,
      );
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [busy, jobId]);

  const call = (kind: Parameters<typeof plansApi.rig>[1], body?: { feedback?: string }) => {
    setError('');
    plansApi.rig(jobId, kind, body).then(setRig, (err: Error) => setError(err.message));
  };
  const image = rig.image;
  const products = rig.products;
  const approved = !!image?.file && image.approved?.file === image.file;

  return (
    <View style={styles.box}>
      <AppText style={styles.title}>{t('rig.title')}</AppText>
      <View style={styles.row}>
        <Button
          small
          variant="secondary"
          label={t(products?.status === 'done' ? 'rig.findAgain' : 'rig.find')}
          onPress={() => call('products')}
          disabled={busy}
        />
        <Button small label={t(image?.file ? 'rig.drawAgain' : 'rig.draw')} onPress={() => call('image')} disabled={busy} />
        {busy ? <Button small variant="ghost" label={t('rig.stop')} onPress={() => call('stop')} /> : null}
      </View>
      {[products, image].map((task, i) =>
        task?.status ? (
          <AppText key={i} variant="small" tone={running(task) ? 'secondary' : task.status === 'failed' || task.status === 'running' ? 'warn' : 'secondary'}>
            {running(task)
              ? `⏳ ${task.message || t('rig.working')}`
              : task.status === 'running'
                ? t('rig.interrupted')
                : task.message || (task.status === 'failed' ? t('rig.failed') : '')}
          </AppText>
        ) : null,
      )}
      {error ? <AppText tone="bad">{error}</AppText> : null}
      {image?.file ? (
        <View style={styles.stack}>
          <Image
            source={serverUrl(`/api/rig-files/${image.file}`)}
            style={[styles.picture, { backgroundColor: '#fff' }]}
            contentFit="contain"
            accessibilityLabel={t('rig.pictureAlt')}
          />
          {image.check?.checks ? (
            <View style={styles.row}>
              {CHECKS.filter((k) => image.check?.checks?.[k] != null).map((k) => (
                <View key={k} style={[styles.badge, { backgroundColor: image.check?.checks?.[k] ? colors.accentSoft : colors.surfaceRaised }]}>
                  <AppText variant="tiny" tone={image.check?.checks?.[k] ? 'accent' : 'bad'}>
                    {image.check?.checks?.[k] ? '✓ ' : '✗ '}
                    {t(`rig.check.${k}`)}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
          {image.check?.matches === true ? (
            <AppText variant="small" tone="ok">
              {t('rig.checkOk')}
            </AppText>
          ) : null}
          {image.check?.matches === false ? (
            <>
              <AppText variant="small" tone="warn">
                {t('rig.checkProblems')}
              </AppText>
              {(image.check.problems ?? []).map((p) => (
                <AppText key={p} variant="small">
                  • {p}
                </AppText>
              ))}
            </>
          ) : null}
          {image.check && image.check.matches == null ? (
            <AppText variant="small" tone="secondary">
              {image.check.error || t('rig.checkNone')}
            </AppText>
          ) : null}
          {(image.attempts?.length ?? 0) > 1 ? (
            <AppText variant="small" tone="secondary">
              {t('rig.drafts', { count: image.attempts?.length ?? 0 })}
            </AppText>
          ) : null}
          {approved ? (
            <AppText variant="small" tone="ok">
              {t('rig.approved')}
            </AppText>
          ) : !running(image) ? (
            <View style={styles.stack}>
              <AppText variant="small" tone="secondary">
                {t('rig.yourCheck')}
              </AppText>
              <TextField value={notes} onChangeText={setNotes} placeholder={t('rig.notesPh')} multiline />
              <View style={styles.row}>
                <Button small variant="secondary" label={t('rig.looksRight')} onPress={() => call('image/approve')} />
                <Button small label={t('rig.fix')} onPress={() => notes.trim() && call('image', { feedback: notes })} disabled={!notes.trim()} />
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
      {products?.items?.length ? (
        <View style={styles.products}>
          {products.items.map((p) => (
            <View key={`${p.component}-${p.url}`} style={styles.product}>
              {p.photo_file ? <Image source={serverUrl(`/api/rig-files/${p.photo_file}`)} style={styles.photo} contentFit="contain" /> : null}
              <AppText style={styles.productNum}>
                #{p.component} {p.component_name}
              </AppText>
              <AppText accessibilityRole="link" onPress={() => openLink(p.url)} style={styles.productName}>
                {p.title}
              </AppText>
              {[p.brand, p.variant, p.price].filter(Boolean).length ? (
                <AppText variant="small" tone="secondary">
                  {[p.brand, p.variant, p.price].filter(Boolean).join(' · ')}
                </AppText>
              ) : null}
              {p.note ? (
                <AppText variant="small" tone="secondary">
                  {p.note}
                </AppText>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      {products?.gaps?.length ? (
        <>
          <AppText variant="small" tone="secondary">
            {t('rig.noProduct')}
          </AppText>
          {products.gaps.map((g) => (
            <AppText key={g.component} variant="small" tone="secondary">
              #{g.component}: {g.reason}
            </AppText>
          ))}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  stack: { gap: Spacing.sm },
  picture: { width: '100%', aspectRatio: 1, borderRadius: Radius.md },
  badge: { borderRadius: Radius.full, paddingHorizontal: 8, paddingVertical: 3 },
  box: { backgroundColor: Skin.soft, borderWidth: 1, borderColor: Skin.line, borderRadius: round(15), padding: 20, gap: 10 },
  title: { fontSize: 17, lineHeight: 25, fontWeight: '700' },
  products: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  product: { flexGrow: 1, flexBasis: 180, backgroundColor: Skin.soft, borderWidth: 1, borderColor: Skin.line, borderRadius: round(12), padding: 10, gap: 5 },
  productNum: { color: DASH.lime, fontSize: 11, lineHeight: 16, fontWeight: '700', letterSpacing: 0.5 },
  productName: { fontSize: 13, lineHeight: 19, fontWeight: '700', textDecorationLine: 'underline' },
  photo: { width: '100%', aspectRatio: 1, borderRadius: round(8), backgroundColor: '#fff' },
});
