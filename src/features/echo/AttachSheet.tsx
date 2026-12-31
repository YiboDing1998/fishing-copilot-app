import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { useQuery } from '@tanstack/react-query';
import { Fish, LocateFixed, NotebookText } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Sheet } from '@/components/ui/sheet';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { TextField } from '@/components/ui/text-field';
import { GEAR_KINDS, type GearKind } from '@/services/api/gear';
import { placeOf, watersNear } from '@/services/api/geo';
import { plansApi } from '@/services/api/plans';
import { photoUrl } from '@/services/api/posts';
import { useFeed, useMyPosts } from '@/services/queries';
import { Spacing, useTheme } from '@/theme';
import { daysAgo } from '@/utils/dates';
import { GEAR_BRANDS } from '../collection/data/gear-catalog';
import { useGear } from '../collection/queries';
import { dayLabel, postTitle } from '../community/post-text';
import { PinMap, type PinMapHandle } from '../log/PinMap';
import type { Attachment } from '../plan/attachments';
import { TITLE_MAX, postFacts } from './post-facts';

export type SheetKind = 'plan' | 'gear' | 'post' | 'place';
type ListProps = { attached: Attachment[]; onToggle: (item: Attachment) => void };
type Props = ListProps & {
  kind: SheetKind;
  visible: boolean;
  /** Echo's own conversation, which is not a plan. */
  echoId: string;
  onClose: () => void;
};

/** Picks what goes with a message to Echo: my plans, gear (mine or any), posts (mine or others'), a place. */
export function AttachSheet({ kind, visible, echoId, attached, onToggle, onClose }: Props) {
  const { t } = useTranslation();
  const [place, setPlace] = useState<Attachment | null>(null);
  // The map starts empty each time it opens, so the last place does not stay ready to add.
  const close = () => {
    setPlace(null);
    onClose();
  };
  const count = attached.filter((a) => a.kind === kind).length;
  const footer =
    kind === 'place' ? (
      <Button
        label={t('attach.addPlace')}
        disabled={!place}
        onPress={() => {
          // Adds, never takes away: the same place picked a second time stays attached.
          if (place && !has(attached, place.key)) onToggle(place);
          close();
        }}
      />
    ) : (
      <Button label={count ? t('attach.doneCount', { n: count }) : t('attach.done')} onPress={close} />
    );
  return (
    <Sheet visible={visible} title={t(`attach.${kind}`)} onClose={close} footer={footer}>
      {kind === 'plan' ? <Plans echoId={echoId} attached={attached} onToggle={onToggle} onClose={close} /> : null}
      {kind === 'gear' ? <Gear attached={attached} onToggle={onToggle} /> : null}
      {kind === 'post' ? <Posts attached={attached} onToggle={onToggle} /> : null}
      {kind === 'place' ? <Place onChange={setPlace} /> : null}
    </Sheet>
  );
}

const has = (attached: Attachment[], key: string) => attached.some((a) => a.key === key);

/** Two choices side by side: mine, or everything. */
function Sides({ all, onChange, labels }: { all: boolean; onChange: (all: boolean) => void; labels: [string, string] }) {
  return (
    <View style={styles.row}>
      <Chip label={labels[0]} selected={!all} onPress={() => onChange(false)} />
      <Chip label={labels[1]} selected={all} onPress={() => onChange(true)} />
    </View>
  );
}

function Plans({ echoId, attached, onToggle, onClose }: ListProps & { echoId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const plans = useQuery({ queryKey: ['conversations'], queryFn: () => plansApi.list() });
  const items = plans.data?.filter((p) => p.id !== echoId);
  const ago = (u: number) => {
    const d = daysAgo(u);
    return d === 0 ? t('common.today') : d === 1 ? t('common.yesterday') : t('common.daysAgo', { count: d });
  };
  const create = () => {
    onClose();
    router.push('/new');
  };
  return (
    <>
      <Button small variant="secondary" label={t('echo.newPlan')} onPress={create} style={styles.start} />
      {!items ? plans.error ? <ErrorView message={plans.error.message} onRetry={() => void plans.refetch()} /> : <LoadingView /> : null}
      {items && !items.length ? <EmptyView title={t('history.empty')} /> : null}
      {items?.length ? (
        <RowGroup>
          {items.map((p) => (
            <RowItem
              key={p.id}
              title={p.title}
              subtitle={ago(p.updated)}
              icon={<NotebookText size={19} color={colors.text} />}
              selected={has(attached, `plan:${p.id}`)}
              onPress={() => onToggle({ key: `plan:${p.id}`, kind: 'plan', title: p.title, link: `#/c/${p.id}` })}
            />
          ))}
        </RowGroup>
      ) : null}
    </>
  );
}

/** Every series of the add-gear catalog, as gear that can be asked about without owning it. */
const CATALOG = GEAR_BRANDS.flatMap((b) =>
  GEAR_KINDS.flatMap((kind) => (b.series[kind] ?? []).map((name) => ({ id: `${b.name}/${kind}/${name}`, kind, title: `${b.name} ${name}`, spec: '' }))),
);

function Gear({ attached, onToggle }: ListProps) {
  const { t } = useTranslation();
  const gear = useGear();
  const [all, setAll] = useState(false);
  const [filter, setFilter] = useState<GearKind | null>(null);
  const [query, setQuery] = useState('');
  const mine = gear.data?.items.map((g) => ({
    id: g.id,
    kind: g.kind,
    // A name often starts with its brand already ("Shimano Stradic").
    title: g.brand && !g.name.toLowerCase().includes(g.brand.toLowerCase()) ? `${g.brand} ${g.name}` : g.name,
    spec: g.spec ?? '',
  }));
  const source = all ? CATALOG : mine;
  const words = query.trim().toLowerCase();
  const items = source?.filter((g) => (!filter || g.kind === filter) && g.title.toLowerCase().includes(words));
  return (
    <>
      <Sides all={all} onChange={setAll} labels={[t('attach.gearMine'), t('attach.gearAll')]} />
      <View style={[styles.row, styles.wrap]}>
        {GEAR_KINDS.map((k) => (
          <Chip key={k} label={t(`gear.kind.${k}`)} selected={filter === k} onPress={() => setFilter(filter === k ? null : k)} />
        ))}
      </View>
      {/* A text field fills its parent along the main axis, so it needs a row to keep its height. */}
      <View style={styles.row}>
        <TextField value={query} onChangeText={setQuery} placeholder={t('gear.search')} autoCorrect={false} maxLength={40} />
      </View>
      {!items ? gear.error ? <ErrorView message={gear.error.message} onRetry={() => void gear.refetch()} /> : <LoadingView /> : null}
      {items && !items.length ? <EmptyView title={t(!all && !mine?.length ? 'attach.noGear' : 'attach.noMatch')} /> : null}
      {items?.length ? (
        <RowGroup>
          {items.map((g) => {
            const key = `gear:${g.id}`;
            const detail = [t(`gear.kind.${g.kind}`), g.spec, all ? '' : t('attach.owned')].filter(Boolean).join(' · ');
            return (
              <RowItem
                key={key}
                title={g.title}
                subtitle={[t(`gear.kind.${g.kind}`), g.spec].filter(Boolean).join(' · ')}
                selected={has(attached, key)}
                onPress={() => onToggle({ key, kind: 'gear', title: g.title, detail })}
              />
            );
          })}
        </RowGroup>
      ) : null}
    </>
  );
}

function Posts({ attached, onToggle }: ListProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [all, setAll] = useState(false);
  const mine = useMyPosts();
  const feed = useFeed('national');
  const from = all ? feed : mine;
  const items = all ? feed.data?.posts.filter((p) => !p.mine) : mine.data;
  return (
    <>
      <Sides all={all} onChange={setAll} labels={[t('attach.postMine'), t('attach.postOthers')]} />
      {!items ? from.error ? <ErrorView message={from.error.message} onRetry={() => void from.refetch()} /> : <LoadingView /> : null}
      {items && !items.length ? <EmptyView title={t('posts.emptyTitle')} /> : null}
      {items?.length ? (
        <RowGroup>
          {items.map((p) => {
            const key = `post:${p.id}`;
            const title = postTitle(p);
            const image = p.photos[0] ? photoUrl(p.photos[0], true) : undefined;
            return (
              <RowItem
                key={key}
                title={title}
                subtitle={[all ? p.author : null, dayLabel(p.fished_on)].filter(Boolean).join(' · ')}
                icon={image ? <Image source={image} style={styles.thumb} contentFit="cover" /> : <Fish size={19} color={colors.text} />}
                selected={has(attached, key)}
                // Someone else's post goes without what its author typed freely: see postFacts.
                onPress={() =>
                  onToggle({ key, kind: 'post', title: all ? title.slice(0, TITLE_MAX) : title, detail: postFacts(p, !all), link: `#/p/${p.id}`, image })
                }
              />
            );
          })}
        </RowGroup>
      ) : null}
      {/* Others' posts come a page at a time: the list is what the community tab has loaded, and reads on from here. */}
      {all && feed.hasNextPage ? (
        <Button small variant="secondary" label={t('common.more')} onPress={() => void feed.fetchNextPage()} loading={feed.isFetchingNextPage} />
      ) : null}
    </>
  );
}

type Point = { lat: number; lon: number };

/** A point on the map or where the phone is, sent with the water and county there. */
function Place({ onChange }: { onChange: (place: Attachment | null) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const pin = useRef<PinMapHandle>(null);
  const latest = useRef<Point | null>(null);
  const [point, setPoint] = useState<Point | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState(false);

  // The sheet closed: names still being looked up are for nobody, and must not make the closed sheet's place ready to add.
  useEffect(
    () => () => {
      latest.current = null;
    },
    [],
  );

  const pick = async (lat: number, lon: number) => {
    const at = { lat, lon };
    latest.current = at;
    setPoint(at);
    setError(false);
    const spot = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
    setName(spot);
    // Not ready to add until the names are in: Echo is to get the water and the county, not only the numbers.
    onChange(null);
    const [waters, place] = await Promise.all([watersNear(lat, lon), placeOf(lat, lon)]);
    // The pin may have moved on while the names were looked up.
    if (latest.current !== at) return;
    const water = waters[0] ?? '';
    const area = [place?.county, place?.state].filter(Boolean).join(', ');
    const title = water || area || spot;
    setName([water, area].filter(Boolean).join(' · ') || spot);
    onChange({ key: `place:${spot}`, kind: 'place', title, detail: [area, spot].filter((x) => x && x !== title).join(' · ') });
  };
  const locate = async () => {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return setError(true);
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    pin.current?.put(coords.latitude, coords.longitude);
    await pick(coords.latitude, coords.longitude);
  };

  return (
    <>
      <PinMap ref={pin} point={point} start={{ lat: 47.6, lon: -122.33, delta: 0.6 }} onPick={(lat, lon) => void pick(lat, lon)} />
      <Button
        small
        variant="secondary"
        label={t('log.myLocation')}
        icon={<LocateFixed size={15} color={colors.text} />}
        onPress={() => void locate().catch(() => setError(true))}
        style={styles.start}
      />
      <AppText tone={error ? 'bad' : name ? 'default' : 'secondary'}>{error ? t('log.noLocation') : name || t('attach.placeHint')}</AppText>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.sm },
  wrap: { flexWrap: 'wrap' },
  start: { alignSelf: 'flex-start' },
  thumb: { width: 38, height: 38, borderRadius: 12 },
});
