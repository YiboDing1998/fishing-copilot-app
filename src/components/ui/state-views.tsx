import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Spacing, useTheme } from '@/theme';
import { AppText } from './app-text';
import { Button } from './button';

/** Loading, error (with retry) and empty states for a page or block. */
export function LoadingView() {
  const { colors } = useTheme();
  return (
    <View style={styles.box}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.box}>
      <AppText tone="bad" style={styles.center}>
        {message}
      </AppText>
      {onRetry ? <Button small variant="secondary" label={t('common.retry')} onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyView({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <View style={styles.box}>
      <AppText variant="h3" style={styles.center}>
        {title}
      </AppText>
      {text ? (
        <AppText tone="secondary" style={styles.center}>
          {text}
        </AppText>
      ) : null}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { paddingVertical: Spacing.xl, alignItems: 'center', gap: Spacing.sm + 4 },
  center: { textAlign: 'center' },
});
