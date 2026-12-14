import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Radius, Spacing, useTheme } from '@/theme';
import { AppText } from './app-text';

type Props = { visible: boolean; title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode };

/** A bottom sheet with a title, close button, scrolling body and a fixed footer (the main action). */
export function Sheet({ visible, title, onClose, children, footer }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* The sheet rides up with the keyboard, in step with it. */}
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Pressable style={[styles.fill, { backgroundColor: colors.overlay }]} onPress={onClose} accessibilityLabel={t('common.close')} />
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: insets.bottom + Spacing.md }]}>
          <View style={styles.head}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              style={[styles.close, { backgroundColor: colors.surfaceRaised }]}
            >
              <X size={18} color={colors.text} />
            </Pressable>
            <AppText style={styles.title}>{title}</AppText>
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
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: Spacing.md },
  title: { fontSize: 17, fontWeight: '700' },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  body: { padding: Spacing.md, gap: Spacing.md },
  footer: { paddingHorizontal: Spacing.md },
});
