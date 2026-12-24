import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { AppText } from './app-text';

type Props = {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  onPress?: () => void;
  tone?: 'default' | 'warn' | 'bad';
  /** A switch instead of a chevron. */
  value?: boolean;
  onValueChange?: (value: boolean) => void;
  right?: React.ReactNode;
};

/**
 * A settings row as in the web app (.row-item): an icon tile, a title and a one-line note, then a chevron or a switch.
 * Rows inside a RowGroup are split by a thin line.
 */
export function RowItem({ title, subtitle, icon, onPress, tone = 'default', value, onValueChange, right }: Props) {
  const { colors } = useTheme();
  const isSwitch = onValueChange !== undefined;
  const tile = tone === 'bad' ? colors.badSoft : tone === 'warn' ? colors.warnSoft : colors.iconTile;
  return (
    <Pressable
      onPress={isSwitch ? () => onValueChange?.(!value) : onPress}
      disabled={!onPress && !isSwitch}
      accessibilityRole={isSwitch ? 'switch' : 'button'}
      accessibilityState={isSwitch ? { checked: !!value } : undefined}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceRaised }]}
    >
      {icon ? <View style={[styles.icon, { backgroundColor: tile }]}>{icon}</View> : null}
      <View style={styles.text}>
        <AppText numberOfLines={1} style={[styles.title, tone === 'bad' && { color: colors.badText }]}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText numberOfLines={2} tone="secondary" style={styles.sub}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right}
      {isSwitch ? <Toggle on={!!value} /> : onPress ? <ChevronRight size={18} color={colors.muted} /> : null}
    </Pressable>
  );
}

/** The web app's switch: a 46×28 track, the knob dark on the accent when on. The row is what is pressed. */
function Toggle({ on }: { on: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: on ? colors.accent : colors.switchOff }]}>
      <View style={[styles.knob, { backgroundColor: on ? colors.onAccent : colors.onAccent, transform: [{ translateX: on ? 18 : 0 }] }]} />
    </View>
  );
}

/** Rows grouped in one rounded block, split by thin lines. */
export function RowGroup({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {rows.map((row, i) => (
        <View key={i} style={i ? [styles.split, { borderTopColor: colors.divider }] : undefined}>
          {row}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  split: { borderTopWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13 },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2, minWidth: 0 },
  title: { fontSize: 14, lineHeight: 21, fontWeight: '600' },
  sub: { fontSize: 12, lineHeight: 18 },
  track: { width: 46, height: 28, borderRadius: 14, padding: 3 },
  knob: { width: 22, height: 22, borderRadius: 11 },
});
