import React from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { create } from 'zustand';
import { useTheme } from '@/theme';
import { AppText } from './app-text';

export type DialogButton = { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void };
type Open = { title: string; message?: string; buttons: DialogButton[] };

const useDialog = create<{ open: Open | null }>(() => ({ open: null }));

/**
 * A message or a choice, with the arguments of Alert.alert; no buttons means one "OK".
 * iPhone: the system's own alert. The dialog below hangs on the root screen, and iOS shows nothing over a screen that
 * already has another one on top (history, new plan, log a catch): the question never appeared and the app stood still.
 * Android and the web: drawn by the app (React Native's Alert does nothing on the web).
 */
export function dialog(title: string, message?: string, buttons?: DialogButton[]) {
  if (Platform.OS === 'ios') {
    Alert.alert(title, message, buttons);
    return;
  }
  useDialog.setState({ open: { title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] } });
}

/** Mounted once at the root (src/app/_layout.tsx). */
export function DialogHost() {
  const { colors } = useTheme();
  const open = useDialog((s) => s.open);
  const close = () => useDialog.setState({ open: null });
  const choose = (b: DialogButton) => {
    close();
    b.onPress?.();
  };
  const cancel = open?.buttons.find((b) => b.style === 'cancel');
  // Actions first, Cancel last, one per line, as the web app's confirm sheets.
  const ordered = open ? [...open.buttons.filter((b) => b.style !== 'cancel'), ...(cancel ? [cancel] : [])] : [];
  return (
    <Modal visible={!!open} transparent animationType="fade" onRequestClose={() => (cancel ? choose(cancel) : close())}>
      <Pressable style={[styles.fill, { backgroundColor: colors.overlay }]} onPress={() => (cancel ? choose(cancel) : undefined)}>
        <Pressable style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppText style={styles.title}>{open?.title}</AppText>
          {open?.message ? (
            <AppText tone="secondary" style={styles.message}>
              {open.message}
            </AppText>
          ) : null}
          <View style={styles.buttons}>
            {ordered.map((b) => {
              const main = b.style !== 'cancel' && ordered.length <= 2;
              const danger = b.style === 'destructive';
              return (
                <Pressable
                  key={b.text}
                  onPress={() => choose(b)}
                  accessibilityRole="button"
                  style={[
                    styles.button,
                    { borderColor: colors.border },
                    main && !danger && { backgroundColor: colors.accent, borderColor: colors.accent },
                    danger && { backgroundColor: colors.badSoft, borderColor: colors.badSoft },
                  ]}
                >
                  <AppText style={[styles.buttonText, main && !danger && { color: colors.onAccent }, danger && { color: colors.badText }]}>{b.text}</AppText>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  box: { width: '100%', maxWidth: 380, borderRadius: 16, borderWidth: 1, padding: 20, gap: 8 },
  title: { fontSize: 17, fontWeight: '700' },
  message: { fontSize: 14, lineHeight: 21 },
  buttons: { gap: 8, marginTop: 10 },
  button: { borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  buttonText: { fontSize: 15, fontWeight: '700' },
});
