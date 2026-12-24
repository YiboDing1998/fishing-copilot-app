import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { FormInput } from '@/components/ui/form-input';
import { Skin, useTheme, round } from '@/theme';

/** A row of the form: its name on the left, the fields on the right, a line under it (.pc-field). */
export function Field({ label, first, children }: { label: string; first?: boolean; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.field, first ? styles.first : null, { borderBottomColor: colors.divider }]}>
      <AppText tone="secondary" style={styles.label}>
        {label}
      </AppText>
      <View style={styles.fieldBody}>{children}</View>
    </View>
  );
}

/** One of several to pick (.pc-chip): white when picked, or lime where the fish is confirmed. */
export function Pick({ label, small, on, lime, onPress }: { label: string; small?: string; on: boolean; lime?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const fill = lime ? colors.accent : colors.text;
  const ink = on ? (lime ? colors.onAccent : Skin.page) : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.pick, on ? { backgroundColor: fill, borderColor: fill } : { borderColor: colors.border }]}
    >
      <AppText style={[styles.pickText, { color: ink }, on ? styles.bold : null]}>
        {label}
        {small ? <AppText style={[styles.pickSmall, { color: on ? ink : colors.textSecondary }]}>{`  ${small}`}</AppText> : null}
      </AppText>
    </Pressable>
  );
}

/** Two or three choices in one box (.pc-seg). */
export function Segments<V extends string>({ options, value, onPick }: { options: [V, string][]; value: V | ''; onPick: (v: V) => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.seg, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityRole="radiogroup">
      {options.map(([v, label]) => (
        <Pressable
          key={v}
          onPress={() => onPick(v)}
          accessibilityRole="radio"
          accessibilityState={{ selected: v === value }}
          style={[styles.segItem, v === value ? { backgroundColor: colors.surfaceRaised } : null]}
        >
          <AppText tone={v === value ? 'default' : 'secondary'} style={styles.segText}>
            {label}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

/** A number with its unit inside the box (.pc-num). */
export function Num({ value, onChange, placeholder, unit }: { value: string; onChange: (v: string) => void; placeholder: string; unit: string }) {
  return (
    <View style={styles.num}>
      <FormInput
        value={value}
        onChangeText={(v) => onChange(v.replace(/[^0-9.]/g, ''))}
        placeholder={placeholder}
        keyboardType="decimal-pad"
        style={styles.numInput}
      />
      <AppText tone="secondary" style={styles.unit}>
        {unit}
      </AppText>
    </View>
  );
}

/** A small line of explanation (.pc-hint). */
export function Hint({ children }: { children: React.ReactNode }) {
  return (
    <AppText tone="secondary" style={styles.hint}>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', gap: 12, paddingVertical: 16, borderBottomWidth: 1 },
  first: { paddingTop: 4 },
  label: { width: 60, fontSize: 13, lineHeight: 20, paddingTop: 8 },
  fieldBody: { flex: 1, minWidth: 0, gap: 10 },
  pick: { borderWidth: 1, borderRadius: round(999), paddingVertical: 7, paddingHorizontal: 13 },
  pickText: { fontSize: 14, lineHeight: 21 },
  pickSmall: { fontSize: 12 },
  bold: { fontWeight: '600' },
  seg: { flexDirection: 'row', alignSelf: 'flex-start', borderWidth: 1, borderRadius: round(10), padding: 3 },
  segItem: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 7 },
  segText: { fontSize: 13, lineHeight: 19, fontWeight: '600' },
  num: { flex: 1, justifyContent: 'center' },
  numInput: { paddingRight: 34 },
  unit: { position: 'absolute', right: 12, fontSize: 13 },
  hint: { fontSize: 12.5, lineHeight: 18 },
});
