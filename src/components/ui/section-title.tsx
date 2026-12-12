import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Spacing } from '@/theme';
import { AppText } from './app-text';

/** A heading between blocks of a page, with an optional action on the right. */
export function SectionTitle({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <AppText variant="h2">{title}</AppText>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.sm },
});
