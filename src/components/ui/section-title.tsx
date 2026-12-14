import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from './app-text';

/** A heading between blocks of a page, as in the web app (.view-h2): small, bold, spaced capitals, muted. */
export function SectionTitle({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <AppText tone="secondary" style={styles.text}>
        {title.toUpperCase()}
      </AppText>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: -6 },
  text: { fontSize: 12, fontWeight: '700', letterSpacing: 1.6 },
});
