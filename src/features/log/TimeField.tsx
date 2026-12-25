import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { AppText } from '@/components/ui/app-text';
import { currentLocale } from '@/i18n';
import { Radius, useTheme } from '@/theme';
import { localNow } from './picked';

const toDate = (v: string) => new Date(v.length === 16 ? `${v}:00` : v);

/** The time of a catch, "YYYY-MM-DDTHH:MM" local, never in the future: the system date and time picker. */
export function TimeField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { colors, resolvedMode } = useTheme();
  const max = new Date();
  const pick = (d?: Date) => d && onChange(localNow(d > max ? max : d));
  if (Platform.OS === 'ios') {
    return (
      <View style={styles.row}>
        <DateTimePicker value={toDate(value)} mode="datetime" display="compact" maximumDate={max} onChange={(_, d) => pick(d)} themeVariant={resolvedMode} />
      </View>
    );
  }
  // Android has no date-and-time picker in one: the date dialog, then the time dialog.
  const openAndroid = () =>
    DateTimePickerAndroid.open({
      value: toDate(value),
      mode: 'date',
      maximumDate: max,
      onChange: (e, day) => {
        if (e.type !== 'set' || !day) return;
        DateTimePickerAndroid.open({
          value: day,
          mode: 'time',
          onChange: (e2, time) => {
            if (e2.type === 'set' && time) pick(time);
          },
        });
      },
    });
  return (
    <Pressable onPress={openAndroid} accessibilityRole="button" style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.text }]}>
      <AppText>{toDate(value).toLocaleString(currentLocale(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  box: { borderWidth: 2, borderRadius: Radius.lg, paddingHorizontal: 14, minHeight: 52, justifyContent: 'center' },
});
