import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { AppText } from '@/components/ui/app-text';
import { serverText as tr } from '@/i18n/server-text';
import type { JobState, RigComponent } from '@/services/api/plan-types';
import { openLink } from '../Markdown';
import { Bullets, Heading, IntelCard, Muted, Quote } from './bits';
import { RigExtras } from './RigExtras';

/* The Setup tab, as the web app's dashboard.js setup(): the rig with its check, the drawn rig (rod tip → hook) and the
   numbered parts, then how to rig it, how to fish it, the gear rules check and the local evidence. */

/** Rod tip to hook as nodes on a line; "attached" sits on the part above, "dropper" hangs off the line (rig/topology.py). */
function RigDiagram({ components }: { components: RigComponent[] }) {
  const rowH = 62;
  const w = 360;
  const h = 40 + components.length * rowH;
  const pos: { x: number; y: number; parent?: number; kind?: string }[] = [];
  let lastLine: number | null = null;
  let lastHolder: number | null = null;
  components.forEach((c, i) => {
    const place = c.placement || 'line';
    const y = 30 + i * rowH;
    if (place === 'attached' && lastHolder !== null) pos.push({ x: 104, y, parent: lastHolder, kind: 'attached' });
    else if (place === 'dropper' && lastLine !== null) {
      pos.push({ x: 104, y, parent: lastLine, kind: 'dropper' });
      lastHolder = i;
    } else {
      pos.push({ x: 60, y });
      if (!['rod', 'reel'].includes(place)) lastLine = lastHolder = i;
    }
  });
  const main = pos.filter((p) => p.parent === undefined);
  return (
    <Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} style={styles.rig}>
      {main.length > 1 ? <Line x1={60} y1={main[0].y} x2={60} y2={main[main.length - 1].y} stroke="#9FB1A9" strokeWidth={2} /> : null}
      {pos.map((p, i) => {
        if (p.parent === undefined) return null;
        const from = pos[p.parent];
        return (
          <Path
            key={`l${i}`}
            d={`M${from.x} ${from.y} C${from.x + 30} ${from.y} ${p.x - 30} ${p.y} ${p.x} ${p.y}`}
            stroke="#9FB1A9"
            strokeWidth={p.kind === 'dropper' ? 2 : 1.5}
            strokeDasharray={p.kind === 'dropper' ? undefined : '4 3'}
            fill="none"
          />
        );
      })}
      {components.map((c, i) => {
        const { x, y } = pos[i];
        const local = c.basis === 'local_source';
        return (
          <React.Fragment key={i}>
            <Circle cx={x} cy={y} r={11} fill={local ? '#B5EA79' : '#142320'} stroke="#B5EA79" strokeWidth={2} />
            <SvgText x={x} y={y + 4} textAnchor="middle" fill={local ? '#132315' : '#E7EEEA'} fontSize={11} fontWeight="700">
              {String(i + 1)}
            </SvgText>
            <SvgText x={x + 22} y={y + 1} fill="#E7EEEA" fontSize={13} fontWeight="700">
              {c.name}
            </SvgText>
            <SvgText x={x + 22} y={y + 18} fill="#9FB1A9" fontSize={11}>
              {(c.spec || '').slice(0, 40)}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

export function SetupTab({ state, jobId }: { state: JobState; jobId: string }) {
  const s = state.setup;
  // Owner 12/21: with no confirmed spot no rig is designed; say so instead of "not generated yet"
  const noSpot = ['none', 'species_absent'].includes(state.recommendation?.kind ?? '') && !!state.done_stages?.includes('setup');
  if (!s)
    return (
      <View style={styles.empty}>
        <Muted>
          {tr(
            noSpot
              ? 'No setup for this plan: no spot was confirmed for this day (see the summary above). Pick another day and the setup is made for that trip.'
              : 'The setup has not been generated yet.',
          )}
        </Muted>
      </View>
    );
  const parts = s.components ?? [];
  const chk = s.checks;
  return (
    <View style={styles.stack}>
      <View style={styles.panel}>
        {s.weather_hold ? (
          <AppText tone="warn">
            {tr(`For ${s.weather_hold} on a day the weather allows: on this date the conditions are not safe (see the summary above).`)}
          </AppText>
        ) : null}
        <AppText style={styles.rigName}>{s.rig_name}</AppText>
        {s.summary ? <Muted>{s.summary}</Muted> : null}
        {chk?.problems?.length ? (
          <View style={styles.why}>
            <AppText style={styles.whyTitle}>{tr('Double-check these parts')}</AppText>
            <Bullets items={chk.problems} />
          </View>
        ) : chk ? (
          <AppText style={styles.ok}>
            {tr(`✓ Parts checked for fit (float weight, line/leader, rod/reel)${chk.repaired ? ' — fixed automatically' : ''}. `) +
              (chk.local_sources ? tr(`Built from ${chk.local_sources} local report(s).`) : tr('No local rig reports were found; based on general knowledge.'))}
          </AppText>
        ) : null}
        <View style={styles.visual}>
          <RigDiagram components={parts} />
          <Muted style={styles.legend}>{tr('● filled = from local sources · ○ = general knowledge · dashed = sits on the part above')}</Muted>
        </View>
        <Heading>{tr('Components (rod tip → hook)')}</Heading>
        <View>
          {parts.map((c, i) => (
            <View key={i} style={[styles.part, i < parts.length - 1 && styles.partLine]}>
              <View style={styles.num}>
                <AppText style={styles.numText}>{i + 1}</AppText>
              </View>
              <View style={styles.partBody}>
                <View style={styles.partTop}>
                  <AppText style={styles.partName}>{c.name}</AppText>
                  {c.basis === 'local_source' && c.source_url ? (
                    <AppText style={[styles.basis, styles.basisLocal]} onPress={() => openLink(c.source_url as string)}>
                      {tr('local source').toUpperCase()}
                    </AppText>
                  ) : (
                    <AppText style={styles.basis}>{tr('general').toUpperCase()}</AppText>
                  )}
                </View>
                {c.spec ? <AppText style={styles.spec}>{c.spec}</AppText> : null}
                {c.connection ? <AppText style={styles.conn}>{`↳ ${c.connection}`}</AppText> : null}
              </View>
            </View>
          ))}
        </View>
      </View>
      <RigExtras jobId={jobId} initial={state.rig ?? {}} />
      <IntelCard title={tr('How to rig it')}>
        <Bullets items={s.steps} />
      </IntelCard>
      <IntelCard title={tr('How to fish it')}>
        <Bullets items={s.techniques} />
        {s.bait_options?.length ? <Heading>{tr('Bait / lure options')}</Heading> : null}
        <Bullets items={s.bait_options} />
      </IntelCard>
      <IntelCard title={tr('Gear rules check')}>
        <AppText style={styles.p}>{s.gear_rule_check || tr('No gear rules were verified for this spot.')}</AppText>
      </IntelCard>
      {state.setup_notes?.length ? (
        <IntelCard title={tr('Local setup evidence')}>
          {state.setup_notes.slice(0, 8).map((n, i) => (
            <View key={i}>
              <AppText tone="secondary" style={styles.k}>{`${n.topic}: ${n.detail}`}</AppText>
              <Quote text={n.quote} url={n.url} />
            </View>
          ))}
        </IntelCard>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 15 },
  empty: { padding: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: '#29403C', borderRadius: 12 },
  panel: { backgroundColor: '#142320', borderWidth: 1, borderColor: '#30433D', padding: 20, borderRadius: 15, gap: 10 },
  rigName: { fontSize: 21, fontWeight: '700' },
  why: { borderWidth: 1, borderColor: '#6F6243', backgroundColor: '#2A2620', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, gap: 8 },
  whyTitle: { color: '#F3D89A', fontWeight: '700' },
  ok: { color: '#B5EA79', fontSize: 13 },
  visual: {
    backgroundColor: '#20332C',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#53735D',
    borderRadius: 13,
    padding: 19,
    alignItems: 'center',
    gap: 14,
  },
  rig: { maxWidth: 340 },
  legend: { textAlign: 'center' },
  part: { flexDirection: 'row', gap: 12, paddingVertical: 12 },
  partLine: { borderBottomWidth: 1, borderBottomColor: '#22362F' },
  num: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: '#B5EA79', alignItems: 'center', justifyContent: 'center' },
  numText: { color: '#B5EA79', fontSize: 12, fontWeight: '700' },
  partBody: { flex: 1, minWidth: 0 },
  partTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  partName: { fontSize: 15, fontWeight: '700', color: '#EEF4F0', flexShrink: 1 },
  basis: {
    fontSize: 10,
    letterSpacing: 0.5,
    color: '#8EA398',
    borderWidth: 1,
    borderColor: '#3A5148',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  basisLocal: { color: '#B5EA79', borderColor: '#5D7E4C' },
  spec: { marginTop: 4, color: '#D2DED8', fontSize: 14, lineHeight: 21 },
  conn: { marginTop: 3, color: '#8EA398', fontSize: 13, lineHeight: 19 },
  p: { fontSize: 15, lineHeight: 23 },
  k: { fontSize: 12 },
});
