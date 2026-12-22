import React from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { ChevronRight, Circle, CircleCheck } from 'lucide-react-native';
import { Radius, Spacing, useTheme } from '@/theme';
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
  /** In a list to pick from: a check mark instead of the chevron. */
  selected?: boolean;
};

/** A settings-style row: icon, title, subtitle, chevron or switch. */
export function RowItem({ title, subtitle, icon, onPress, tone = 'default', value, onValueChange, right, selected }: Props) {
  const { colors } = useTheme();
  const titleColor = tone === 'bad' ? colors.bad : tone === 'warn' ? colors.warn : colors.text;
  const isSwitch = onValueChange !== undefined;
  return (
    <Pressable
      onPress={isSwitch ? () => onValueChange?.(!value) : onPress}
      disabled={!onPress && !isSwitch}
      accessibilityRole={isSwitch ? 'switch' : 'button'}
      accessibilityState={isSwitch ? { checked: !!value } : selected !== undefined ? { selected } : undefined}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceRaised }]}
    >
      {icon ? <View style={[styles.icon, { backgroundColor: colors.surfaceRaised }]}>{icon}</View> : null}
      <View style={styles.text}>
        <AppText variant="body" style={{ color: titleColor }}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" tone="secondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right}
      {isSwitch ? (
        <Switch
          value={!!value}
          onValueChange={onValueChange}
          trackColor={{ true: colors.accent, false: colors.border }}
          thumbColor="#FFFFFF"
        />
      ) : selected !== undefined ? (
        selected ? <CircleCheck size={22} color={colors.accentText} /> : <Circle size={22} color={colors.border} />
      ) : onPress ? (
        <ChevronRight size={18} color={colors.textSecondary} />
      ) : null}
    </Pressable>
  );
}

/** Rows grouped in one rounded block. */
export function RowGroup({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>{children}</View>;
}

const styles = StyleSheet.create({
  group: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 4, paddingHorizontal: Spacing.md, paddingVertical: 12, minHeight: 56 },
  icon: { width: 34, height: 34, borderRadius: Radius.sm + 2, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
});
