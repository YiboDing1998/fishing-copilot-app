import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Check, Droplet, Fish, MapPin, PencilLine, Ruler, Send, Thermometer, Wind } from 'lucide-react-native';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { Candidate, JobState, Recommendation, Trip } from '@/services/api/plan-types';
import { agoWords } from '@/utils/dates';
import { glance, hourOf, type Tile } from '../glance';
import { openLink } from '../Markdown';
import { Clamp, DASH, IntelCard, Note, StatusBadge } from './bits';
import { PlaceNote } from './FeasibilityCard';

/* The recommended (or scouting) spot, read like a weather app (the web app's dashboard.js primaryCard and
   overview_cards.js): the spot with its two map buttons, the best window as the big answer, tiles of short answers. */

/** The spot: recommended or only a candidate, its name, and the two ways to open it on a map. */
export function SpotCard({ spot, rec, trip, late }: { spot: Candidate; rec: Recommendation; trip?: Trip; late?: boolean }) {
  const { t } = useTranslation();
  const scouting = rec.kind === 'scouting';
  const water = spot.place_precision === 'water'; // only the whole water is known: no exact pin
  const why = spot.feasibility?.verdict === 'unverified' ? 'scoutingWay' : late ? 'scoutingLate' : 'scoutingSpot';
  return (
    <IntelCard>
      <View style={styles.kick}>
        <View style={[styles.pill, scouting && styles.pillWarn]}>
          <View style={[styles.pillDot, scouting && { backgroundColor: DASH.warn }]} />
          <AppText style={[styles.pillText, scouting && { color: DASH.warn }]}>{t(scouting ? 'plan.scouting' : 'plan.recommended')}</AppText>
        </View>
        <StatusBadge status={spot.status} />
      </View>
      <AppText style={styles.name}>{spot.name}</AppText>
      {scouting ? <Note tone="warn">{t(`plan.${why}`)}</Note> : null}
      <Clamp text={spot.description} lines={2} style={styles.description} />
      {spot.coordinates && water ? <Note tone="warn">{t('plan.waterOnly')}</Note> : null}
      {spot.coordinates ? <MapButtons spot={spot} at={spot.coordinates} water={water} /> : null}
      <PlaceNote primary={spot} trip={trip} />
    </IntelCard>
  );
}

function MapButtons({ spot, at, water }: { spot: Candidate; at: NonNullable<Candidate['coordinates']>; water: boolean }) {
  const { t } = useTranslation();
  const showOnMap = () => {
    const point = { lat: at.latitude, lon: at.longitude, spot: true, approximate: water, title: spot.name, by: '' };
    router.push({ pathname: '/map', params: { spot: JSON.stringify(point), at: String(Date.now()) } });
  };
  const query = water ? encodeURIComponent(spot.name) : `${at.latitude},${at.longitude}`;
  return (
    <View style={styles.go}>
      <Pressable onPress={showOnMap} accessibilityRole="button" style={[styles.goBtn, styles.goOwn]}>
        <MapPin size={16} color="#10200F" />
        <AppText style={[styles.goText, { color: '#10200F' }]}>{t(water ? 'plan.ownMapWater' : 'plan.ownMap')}</AppText>
      </Pressable>
      <Pressable
        onPress={() => openLink(`https://www.google.com/maps/search/?api=1&query=${query}`)}
        accessibilityRole="link"
        style={[styles.goBtn, styles.goGoogle]}
      >
        <Send size={16} color="#E7EEEA" />
        <AppText style={styles.goText}>{t(water ? 'plan.findWater' : 'plan.googleMaps')}</AppText>
      </Pressable>
    </View>
  );
}

/** The best window as the big answer, the day under it, and why in two lines (.fc-hero). */
export function WindowHero({ rec, sun }: { rec: Recommendation; sun?: { sunrise?: string; sunset?: string } }) {
  const { t } = useTranslation();
  const win = rec.window;
  return (
    <LinearGradient colors={[DASH.heroA, DASH.heroB]} start={{ x: 0.4, y: 0 }} end={{ x: 0.6, y: 1 }} style={styles.hero}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <RadialGradient id="glow" cx="90%" cy="-10%" rx="77%" ry="60%">
            <Stop offset="0" stopColor="#2C5A3C" stopOpacity={1} />
            <Stop offset="1" stopColor="#2C5A3C" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#glow)" />
      </Svg>
      <AppText style={styles.heroLabel}>{t('plan.bestWindow')}</AppText>
      <AppText style={[styles.heroBig, !win && styles.heroNone]} adjustsFontSizeToFit numberOfLines={1}>
        {win ? `${win.start}–${win.end}` : t('plan.noWindow')}
      </AppText>
      {win ? <DayBar start={win.start} end={win.end} sunrise={sun?.sunrise} sunset={sun?.sunset} /> : null}
      <Clamp text={win ? win.reason : t('plan.noWindowWhy')} lines={2} style={styles.heroWhy} />
    </LinearGradient>
  );
}

const pct = (hour: number): `${number}%` => `${Math.max(0, Math.min(100, (hour / 24) * 100))}%`;

/** The day as a bar: night, daylight from sunrise to sunset, and the fishing window lit (dash_ui.js dayBar). */
function DayBar({ start, end, sunrise, sunset }: { start: string; end: string; sunrise?: string; sunset?: string }) {
  const [rise, set, a, b] = [sunrise, sunset, start, end].map(hourOf);
  const clock = (v?: string) => (v ?? '').slice(11, 16);
  return (
    <View style={styles.day}>
      <View style={styles.track}>
        {rise !== null && set !== null ? <View style={[styles.light, { left: pct(rise), width: pct(set - rise) }]} /> : null}
        {a !== null && b !== null && b > a ? <View style={[styles.win, { left: pct(a), width: pct(b - a) }]} /> : null}
      </View>
      <View style={styles.marks}>
        <AppText style={styles.mark}>0:00</AppText>
        {rise !== null ? <AppText style={[styles.mark, styles.sun, { left: pct(rise) }]}>{`☀\uFE0E ${clock(sunrise)}`}</AppText> : null}
        {set !== null ? <AppText style={[styles.mark, styles.sun, { left: pct(set) }]}>{`☾ ${clock(sunset)}`}</AppText> : null}
        <AppText style={[styles.mark, styles.markEnd]}>24:00</AppText>
      </View>
    </View>
  );
}

const TILE_ICON = { air: Thermometer, wind: Wind, rain: Droplet, legal: Ruler, reports: Fish, doable: Check };
const TILE_TONE = { ok: DASH.lime, warn: DASH.warn, bad: DASH.bad };

/** Tiles of short answers, three to a row (.fc-tiles). */
export function GlanceTiles({ state, spot, rec }: { state: JobState; spot: Candidate; rec: Recommendation }) {
  const { t } = useTranslation();
  const words = ({ key, ...values }: { key: string; [name: string]: string | number }) => t(`plan.glance.${key}`, values);
  const text = (v: Tile['value']) => (typeof v === 'string' ? v : words(v as { key: string }));
  return (
    <View style={styles.tiles}>
      {glance(state, spot, rec, agoWords).map((tile) => {
        const Icon = TILE_ICON[tile.id];
        return (
          <View key={tile.id} style={styles.cell}>
            <View style={styles.tile}>
              <View style={styles.tileHead}>
                <Icon size={13} color="#97AAA4" />
                <AppText style={styles.tileLabel}>{t(`plan.glance.${tile.id}`)}</AppText>
              </View>
              <AppText style={[styles.tileValue, tile.tone && { color: TILE_TONE[tile.tone] }]}>{text(tile.value)}</AppText>
              <AppText style={styles.tileCaption}>{tile.caption.map(words).join(' · ')}</AppText>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const FACT_ICON = {
  rules: Ruler,
  gear: ({ size, color }: { size: number; color: string }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 2v6M12 8a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0M4 15l2.5-2.5" />
    </Svg>
  ),
  license: PencilLine,
};

/** Label and value tiles, two to a row, the last one alone at full width (.fc-facts). */
export function Facts({ items }: { items: { id: keyof typeof FACT_ICON; value?: string }[] }) {
  const { t } = useTranslation();
  const shown = items.filter((x) => x.value);
  return (
    <View style={styles.tiles}>
      {shown.map(({ id, value }, i) => {
        const Icon = FACT_ICON[id];
        return (
          <View key={id} style={i === shown.length - 1 && i % 2 === 0 ? styles.whole : styles.half}>
            <View style={styles.fact}>
              <View style={styles.tileHead}>
                <Icon size={14} color={DASH.lime} />
                <AppText style={styles.factLabel}>{t(`plan.${id}`)}</AppText>
              </View>
              <Clamp text={value} style={styles.factText} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  kick: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 99, paddingVertical: 4, paddingHorizontal: 10, backgroundColor: '#22381C' },
  pillWarn: { backgroundColor: '#3A3016' },
  pillDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: DASH.lime },
  pillText: { fontSize: 12, lineHeight: 18, fontWeight: '600', color: DASH.lime },
  name: { fontSize: 26, lineHeight: 31, fontWeight: '800', letterSpacing: -0.4, marginTop: 2 },
  description: { fontSize: 13.5, color: '#97AAA4' },
  go: { flexDirection: 'row', gap: 8, marginTop: 6 },
  goBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 44, borderRadius: 14, paddingHorizontal: 12 },
  goOwn: { backgroundColor: DASH.lime },
  goGoogle: { backgroundColor: '#18292A', borderWidth: 1, borderColor: DASH.line },
  goText: { flexShrink: 1, fontSize: 13.5, lineHeight: 17, fontWeight: '600' },
  hero: { borderRadius: 24, overflow: 'hidden', paddingTop: 18, paddingHorizontal: 18, paddingBottom: 14 },
  heroLabel: { fontSize: 12.5, lineHeight: 18, fontWeight: '500', color: '#A9CDB5' },
  heroBig: {
    fontSize: 36,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -1.5,
    color: DASH.lime,
    marginTop: 4,
    marginBottom: 14,
    fontVariant: ['tabular-nums'],
  },
  heroNone: { fontSize: 30, letterSpacing: 0, color: '#CFE3D6' },
  heroWhy: { color: '#D4E6DB' },
  day: { marginBottom: 10 },
  track: { height: 10, borderRadius: 6, backgroundColor: '#0A1816' },
  light: { position: 'absolute', top: 0, bottom: 0, borderRadius: 2, backgroundColor: '#2B5240' },
  win: {
    position: 'absolute',
    top: -4,
    bottom: -4,
    borderRadius: 6,
    backgroundColor: DASH.lime,
    shadowColor: DASH.lime,
    shadowOpacity: 0.6,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 0 },
  },
  marks: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  mark: { fontSize: 11, lineHeight: 16, color: '#8FB09F' },
  markEnd: { marginLeft: 'auto' },
  sun: { position: 'absolute', width: 60, marginLeft: -30, textAlign: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', margin: -4 },
  cell: { width: '33.33%', padding: 4 },
  tile: {
    flex: 1,
    backgroundColor: DASH.card,
    borderWidth: 1,
    borderColor: DASH.line,
    borderRadius: 18,
    paddingTop: 11,
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  tileLabel: { fontSize: 11.5, lineHeight: 17, color: '#97AAA4' },
  tileValue: { fontSize: 22, lineHeight: 26, fontWeight: '700', letterSpacing: -0.4, marginTop: 6, marginBottom: 2 },
  tileCaption: { fontSize: 11.5, lineHeight: 15.5, color: '#A9BBB4' },
  half: { width: '50%', padding: 4 },
  whole: { width: '100%', padding: 4 },
  fact: { flex: 1, gap: 4, backgroundColor: '#132622', borderWidth: 1, borderColor: '#29403C', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 },
  factLabel: { fontSize: 11, lineHeight: 16, letterSpacing: 0.3, color: '#97AAA4' },
  factText: { fontSize: 13, lineHeight: 20, color: '#E3ECE7' },
});
