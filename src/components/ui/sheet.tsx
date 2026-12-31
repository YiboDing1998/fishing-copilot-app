import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Radius, Spacing, useTheme } from '@/theme';
import { AppText } from './app-text';

type Props = { visible: boolean; title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode };

/**
 * A bottom sheet with a title, close button, scrolling body and a fixed footer (the main action). It is page-coloured,
 * so tiles, chips and fields look the same on it as on a page.
 */
export function Sheet({ visible, title, onClose, children, footer }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  return (
    // An iPhone shows a modal upright unless told otherwise: it opens the way the page under it is turned (the garage
    // and the pond turn sideways).
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      supportedOrientations={[width > height ? 'landscape' : 'portrait']}
    >
      {/* The sheet rides up with the keyboard, in step with it. */}
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Pressable style={[styles.fill, { backgroundColor: colors.overlay }]} onPress={onClose} accessibilityLabel={t('common.close')} />
        <View style={[styles.sheet, { backgroundColor: colors.background, paddingBottom: insets.bottom + Spacing.md }]}>
          <View style={styles.head}>
            <AppText variant="h2">{title}</AppText>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              style={[styles.close, { backgroundColor: colors.surface }]}
            >
              <X size={18} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: Radius.xxl,
    borderTopRightRadius: Radius.xxl,
    paddingTop: Spacing.md + 2,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md },
  close: { width: 38, height: 38, borderRadius: Radius.md - 1, alignItems: 'center', justifyContent: 'center' },
  body: { padding: Spacing.md, gap: Spacing.md },
  footer: { paddingHorizontal: Spacing.md },
});
