import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { showError } from '@/components/app/show-error';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { catchRecordsApi, type CatchRecord, type Learning } from '@/services/api/catch-records';
import { postsApi, type Post } from '@/services/api/posts';
import { useQuota } from '@/services/queries';
import { queryClient } from '@/services/query';
import { dayLabel, nice } from '../community/post-text';
import { LearningSheet } from './LearningSheet';

/** How often to look again while the server sorts out the words (it takes a few seconds). */
const LOOK_AGAIN_MS = 2500;

/**
 * Under my own catch, for me alone: which trip it belongs to, which fish of the catalog it is when the name fits several,
 * and how it was fished. Kept in the page only, never in the phone's cache: the server answers it with no-store.
 */
export function CatchRecordCards({ post, onChanged }: { post: Post; onChanged: () => void }) {
  const { t } = useTranslation();
  const [record, setRecord] = useState<CatchRecord | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const { data: quota } = useQuota();

  const load = useCallback(
    () =>
      catchRecordsApi.get(post.id).then(
        (r) => {
          setRecord(r);
          setError('');
        },
        (err: Error) => setError(err.message),
      ),
    [post.id],
  );
  useEffect(() => {
    void load();
  }, [load, post]);
  useEffect(() => {
    if (record?.learning?.parse_status !== 'parsing') return;
    const id = setTimeout(() => void load(), LOOK_AGAIN_MS);
    return () => clearTimeout(id);
  }, [record, load]);

  const change = (work: Promise<unknown>) => work.then(onChanged, showError);
  if (error) return <Button small variant="secondary" label={`${error} ${t('common.retry')}`} onPress={() => void load()} />;
  if (!record) return null;
  const { learning, trips } = record;
  const waiting = learning?.parse_status === 'waiting_quota' || learning?.parse_status === 'failed';

  return (
    <>
      {trips.length ? (
        <Card title={t('trip.which')}>
          <AppText variant="small" tone="secondary">
            {t('trip.why')}
          </AppText>
          <View style={styles.chips}>
            {trips.map((x) => (
              <Chip
                key={x.plan_job_id || x.conversation_id}
                label={[x.water, x.state, nice(x.species), dayLabel(x.date)].filter(Boolean).join(' · ')}
                onPress={() => void change(catchRecordsApi.setTrip(post.id, x.conversation_id, x.plan_job_id))}
              />
            ))}
          </View>
        </Card>
      ) : null}
      {post.conversation_id ? (
        <Card title={t('trip.tied')}>
          <View style={styles.chips}>
            <Button small label={t('posts.openPlan')} onPress={() => router.push({ pathname: '/spot/[id]', params: { id: post.conversation_id as string, plan_job_id: post.plan_job_id || undefined } })} />
            <Button small variant="ghost" label={t('trip.untie')} onPress={() => void change(catchRecordsApi.setTrip(post.id, null, post.plan_job_id))} />
          </View>
        </Card>
      ) : null}
      {post.collection?.status === 'choose' ? (
        <Card title={t('trip.fish')}>
          <View style={styles.chips}>
            {[...(post.collection.choices ?? []), { code: 'none', name: t('trip.noneOfThese') }].map((c) => (
              <Chip
                key={c.code}
                label={c.name}
                onPress={() => void change(postsApi.pickSpecies(post.id, c.code).then(() => queryClient.invalidateQueries({ queryKey: ['collection'] })))}
              />
            ))}
          </View>
        </Card>
      ) : null}
      <Card title={t('tell.title')}>
        <AppText variant="small" tone="secondary">
          {t('tell.private')}
        </AppText>
        {learning?.parse_status === 'parsing' ? (
          <View style={styles.chips}>
            <ActivityIndicator />
            <AppText variant="small">{t('tell.parsing')}</AppText>
          </View>
        ) : null}
        {learning ? <Facts learning={learning} /> : null}
        {waiting ? (
          <AppText variant="small" tone="bad">
            {learning.parse_status === 'failed' ? t('tell.failed') : t('tell.waiting')}
          </AppText>
        ) : null}
        <View style={styles.chips}>
          <Button small variant="secondary" label={t(learning ? 'tell.edit' : 'tell.add')} onPress={() => setEditing(true)} />
          {waiting ? (
            <Button
              small
              label={t('common.retry')}
              onPress={() => void catchRecordsApi.setLearning(post.id, { transcript: learning.transcript }).then(setRecord, showError)}
            />
          ) : null}
          {waiting && quota?.status === 'signup_required' ? <Button small label={t('guest.signUp')} onPress={() => router.push('/account')} /> : null}
        </View>
      </Card>
      {editing ? (
        <LearningSheet
          id={post.id}
          learning={learning}
          day={(post.caught_at || `${post.fished_on}T08:00`).slice(0, 16)}
          onClose={() => setEditing(false)}
          onSaved={setRecord}
        />
      ) : null}
    </>
  );
}

function Facts({ learning: l }: { learning: Learning }) {
  const { t } = useTranslation();
  const times = [l.started_at, l.ended_at].map((x) => x?.slice(11, 16) ?? '?').join(' – ');
  const depths = l.depth_min_ft === l.depth_max_ft ? l.depth_min_ft : `${l.depth_min_ft}–${l.depth_max_ft}`;
  const facts: [string, string | null][] = [
    [t('tell.time'), l.started_at || l.ended_at ? times : null],
    [t('tell.gear'), l.gear_text],
    [t('tell.bait'), l.bait_text],
    [t('tell.depth'), l.depth_min_ft != null ? `${depths} ft` : null],
    [t('tell.fate'), l.kept ? t(`tell.${l.kept}`) : null],
    [t('tell.note'), l.private_note],
    [t('tell.words'), l.transcript || null],
  ];
  return (
    <>
      {facts
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <View key={label}>
            <AppText variant="tiny" tone="secondary">
              {label}
            </AppText>
            <AppText variant="bodyRegular">{value}</AppText>
          </View>
        ))}
    </>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 } });
