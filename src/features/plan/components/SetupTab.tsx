import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { AppText } from '@/components/ui/app-text';
import { serverText as tr } from '@/i18n/server-text';
import type { JobState, RigComponent } from '@/services/api/plan-types';
import { openLink } from '../Markdown';
import { Bullets, Clamp, DASH, FcBadge, Fold, Heading, IntelCard, Muted, Quote, ShortList } from './bits';
import { RigExtras } from './RigExtras';
import { Skin, round } from '@/theme';

/* The Setup tab, as the web app's dashboard.js setup(): the rig with its check, the drawn rig (rod tip → hook) and the
   numbered parts, then how to rig it, how to fish it, the gear rules check and the local evidence. */

/** A part's spec in lines that fit the drawing at 11 px (CJK about 11 px a character, others 6), the last one cut with … only when text is left. */
function wrap(text: string, width: number, most: number): string[] {
  const size = (s: string) => [...s].reduce((sum, ch) => sum + (/[\u2e80-\uffef]/.test(ch) ? 11 : 6), 0);
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/(?<=[\s，、。；])/)) {
    if (line && size(line + word) > width) {
      lines.push(line.trim());
      line = '';
    }
    for (const ch of word) {
      // one word wider than the line: cut it at the width
      if (size(line + ch) > width) {
        lines.push(line);
        line = '';
      }
      line += ch;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines.length > most ? [...lines.slice(0, most - 1), lines[most - 1].replace(/.$/u, '…')] : lines;
}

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
      {main.length > 1 ? <Line x1={60} y1={main[0].y} x2={60} y2={main[main.length - 1].y} stroke={Skin.grey} strokeWidth={2} /> : null}
      {pos.map((p, i) => {
        if (p.parent === undefined) return null;
        const from = pos[p.parent];
        return (
          <Path
            key={`l${i}`}
            d={`M${from.x} ${from.y} C${from.x + 30} ${from.y} ${p.x - 30} ${p.y} ${p.x} ${p.y}`}
            stroke={Skin.grey}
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
            <Circle cx={x} cy={y} r={11} fill={local ? Skin.ink : Skin.onMain} stroke={Skin.ink} strokeWidth={2} />
            <SvgText x={x} y={y + 4} textAnchor="middle" fill={local ? Skin.onMain : Skin.ink} fontSize={11} fontWeight="700">
              {String(i + 1)}
            </SvgText>
            <SvgText x={x + 22} y={y + 1} fill={Skin.ink} fontSize={13} fontWeight="700">
              {c.name}
            </SvgText>
            {wrap(c.spec ?? '', w - x - 28, 3).map((line, n) => (
              <SvgText key={n} x={x + 22} y={y + 18 + n * 13} fill={Skin.grey} fontSize={11}>
                {line}
              </SvgText>
            ))}
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

/** The numbered parts with each knot (the drawing names them; owner 12/15: this list opens on tap). */
function Part({ c, n, last }: { c: RigComponent; n: number; last: boolean }) {
  return (
    <View style={[styles.part, !last && styles.partLine]}>
      <View style={styles.num}>
        <AppText style={styles.numText}>{n}</AppText>
      </View>
      <View style={styles.flex}>
        <View style={styles.partTop}>
          <AppText style={styles.partName}>{c.name}</AppText>
          {c.spec ? <AppText style={styles.spec}>{c.spec}</AppText> : null}
          {c.basis === 'local_source' && c.source_url ? (
            <AppText accessibilityRole="link" style={styles.local} onPress={() => openLink(c.source_url as string)}>
              {tr('local').toUpperCase()}
            </AppText>
          ) : null}
        </View>
        {c.connection ? <AppText style={styles.conn}>{`↳ ${c.connection}`}</AppText> : null}
      </View>
    </View>
  );
}

const TOPIC: Record<string, string> = {
  bait_lure: 'Bait / lure',
  technique: 'Technique',
  timing: 'Timing',
  rig: 'Rig',
  line_leader: 'Line / leader',
  depth: 'Depth',
  location: 'Spot',
};

export function SetupTab({ state, jobId }: { state: JobState; jobId: string }) {
  const s = state.setup;
  // Owner 12/21: with no confirmed spot no rig is designed; say so instead of "not generated yet"
  const noSpot = ['none', 'species_absent'].includes(state.recommendation?.kind ?? '') && !!state.done_stages?.includes('setup');
  if (!s)
    return (
      <View style={styles.empty}>
        <Muted>
          {noSpot
            ? 'No setup for this plan: no spot was confirmed for this day (see the summary above). Pick another day and the setup is made for that trip.'
            : 'The setup has not been generated yet.'}
        </Muted>
      </View>
    );
  const parts = s.components ?? [];
  const chk = s.checks;
  const notes = (state.setup_notes ?? []).slice(0, 8);
  return (
    <View style={styles.stack}>
      <IntelCard>
        {s.weather_hold ? (
          <Muted>{`For ${s.weather_hold} on a day the weather allows: on this date the conditions are not safe (see the summary above).`}</Muted>
        ) : null}
        <AppText style={styles.rigName}>{s.rig_name}</AppText>
        <Clamp text={s.summary} style={styles.summary} />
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
          <Muted style={styles.legend}>● filled = from local sources · ○ = general knowledge · dashed = sits on the part above</Muted>
        </View>
        <Fold first title={tr(`Components (rod tip → hook) (${parts.length})`)}>
          <View>
            {parts.map((c, i) => (
              <Part key={i} c={c} n={i + 1} last={i === parts.length - 1} />
            ))}
          </View>
        </Fold>
      </IntelCard>
      <RigExtras jobId={jobId} initial={state.rig ?? {}} />
      <IntelCard title={tr('How to rig it')}>
        <ShortList items={s.steps} show={4} kind="steps" />
      </IntelCard>
      <IntelCard title={tr('How to fish it')}>
        <ShortList items={s.techniques} show={3} kind="dots" />
        {s.bait_options?.length ? <Heading>{tr('Bait / lure options')}</Heading> : null}
        {(s.bait_options ?? []).map((b, i) => (
          <View key={i} style={styles.bait}>
            <AppText style={styles.baitText}>🪝</AppText>
            <View style={styles.flex}>
              <Clamp text={b} lines={2} style={styles.baitText} />
            </View>
          </View>
        ))}
      </IntelCard>
      <IntelCard title={tr('Gear rules check')}>
        <Clamp text={s.gear_rule_check || tr('No gear rules were verified for this spot.')} style={styles.gear} />
      </IntelCard>
      {notes.length ? (
        <IntelCard>
          <Fold first title={tr(`Local setup evidence (${notes.length})`)}>
            {notes.map((n, i) => (
              <View key={i} style={[styles.note, i > 0 && styles.noteLine]}>
                <FcBadge label={tr(TOPIC[n.topic ?? ''] ?? n.topic ?? '')} />
                <Clamp text={n.detail} lines={2} />
                {n.quote ? (
                  <Fold kind="quote" title={tr('Quote')}>
                    <Quote text={n.quote} url={n.url} />
                  </Fold>
                ) : null}
              </View>
            ))}
          </Fold>
        </IntelCard>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  empty: { padding: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: Skin.line, borderRadius: round(12) },
  rigName: { fontSize: 21, lineHeight: 30, fontWeight: '700' },
  summary: { fontSize: 13, lineHeight: 21, color: Skin.grey },
  why: {
    borderWidth: 1,
    borderColor: Skin.unsure,
    backgroundColor: Skin.unsureSoft,
    borderRadius: round(12),
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
  },
  whyTitle: { color: Skin.unsureText, fontWeight: '700' },
  ok: { color: DASH.lime, fontSize: 13, lineHeight: 20 },
  visual: {
    backgroundColor: Skin.soft,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Skin.line,
    borderRadius: round(16),
    padding: 19,
    alignItems: 'center',
    gap: 14,
  },
  rig: { maxWidth: 340 },
  legend: { textAlign: 'center' },
  part: { flexDirection: 'row', gap: 10, paddingVertical: 8 },
  partLine: { borderBottomWidth: 1, borderBottomColor: Skin.line },
  num: { width: 22, height: 22, borderRadius: round(11), borderWidth: 1.5, borderColor: DASH.lime, alignItems: 'center', justifyContent: 'center' },
  numText: { color: DASH.lime, fontSize: 11, lineHeight: 15, fontWeight: '700' },
  partTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, rowGap: 4 },
  partName: { fontSize: 14, lineHeight: 21, fontWeight: '700', color: Skin.ink },
  spec: { flexShrink: 1, color: Skin.grey, fontSize: 12.5, lineHeight: 18 },
  local: {
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.5,
    color: DASH.lime,
    borderWidth: 1,
    borderColor: Skin.ink,
    borderRadius: round(99),
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  conn: { marginTop: 2, color: Skin.grey, fontSize: 11.5, lineHeight: 16 },
  bait: {
    flexDirection: 'row',
    gap: 8,
    borderWidth: 1,
    borderColor: Skin.line,
    backgroundColor: Skin.soft,
    borderRadius: round(14),
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  baitText: { fontSize: 13, lineHeight: 21 },
  gear: { fontSize: 13.5, lineHeight: 22, color: Skin.ink },
  note: { gap: 4, paddingVertical: 8 },
  noteLine: { borderTopWidth: 1, borderTopColor: Skin.line },
});
