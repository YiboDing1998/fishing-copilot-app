import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ArrowUp, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useVoiceInput } from '@/components/app/voice-input';
import { AppText } from '@/components/ui/app-text';
import { menu, type MenuItem } from '@/components/ui/menu';
import { Skin, useTheme, round } from '@/theme';
import { PictureTray } from './PictureTray';
import { usePictures, type Picture } from './usePictures';

/** What is being written: the words (typed or spoken) and the pictures. The page clears it on sending and puts it back when that fails. */
export function useComposer(onProblem: (message: string | null) => void) {
  const [draft, setDraft] = useState('');
  const pictures = usePictures(onProblem);
  const voice = useVoiceInput('echo', (text) => setDraft((d) => [d.trim(), text].filter(Boolean).join(' ')));
  const put = (text: string, withPictures: Picture[] = []) => {
    setDraft(text);
    if (withPictures.length) pictures.setPictures(withPictures);
  };
  const clear = () => {
    setDraft('');
    pictures.setPictures([]);
  };
  return { draft, setDraft, voice, put, clear, onProblem, ...pictures };
}

type Props = {
  state: ReturnType<typeof useComposer>;
  /** Things to ask, sent as they are (Echo's home has them at the end of its thread instead). */
  hints?: string[];
  placeholder: string;
  busy: boolean;
  onSend: (text: string, pictures?: Picture[]) => void;
  /** More choices under ＋, after the camera and the photos. */
  more?: MenuItem[];
};

/** The box of every conversation with Echo (its home and each plan's page): things to ask, ＋ for a photo, the words, the microphone and Send. */
export function Composer({ state, hints = [], placeholder, busy, onSend, more = [] }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [inputHeight, setInputHeight] = useState(38);
  const { draft, setDraft, pictures, add, upload, remove, voice, onProblem } = state;
  // A picture still on its way, or one that failed, holds the message back: it would go without it.
  const canSend = (!!draft.trim() || !!pictures.length) && pictures.every((p) => p.id) && !busy;
  const pick = (fromCamera: boolean) => add(fromCamera).catch((err: Error) => onProblem(err.message));
  const open = () =>
    menu(t('echo.add'), [{ label: t('echo.takePhoto'), go: () => void pick(true) }, { label: t('echo.pickPhotos'), go: () => void pick(false) }, ...more]);
  return (
    <>
      {hints.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hints} keyboardShouldPersistTaps="handled">
          {hints.map((q) => (
            <Pressable key={q} onPress={() => onSend(q)} style={styles.hint}>
              <AppText numberOfLines={1} style={styles.hintText}>
                {q}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <PictureTray pictures={pictures} onRemove={remove} onRetry={(p) => void upload(p)} />
      <View style={styles.box}>
        {voice.bar ?? (
          <>
            <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={t('echo.add')} style={[styles.sq, { backgroundColor: Skin.soft }]}>
              <Plus size={20} color={colors.text} strokeWidth={2.2} />
            </Pressable>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={placeholder}
              placeholderTextColor={colors.muted}
              multiline
              // The web draws a multiline box as a <textarea>, two rows tall and not growing: one row, grown to its text
              // up to maxHeight (the web app's .ec-input), so it lines up with ＋ and Send.
              rows={1}
              onContentSizeChange={(e) => Platform.OS === 'web' && setInputHeight(e.nativeEvent.contentSize.height)}
              onKeyPress={(e) => {
                // The web preview: Enter sends, Shift+Enter makes a new line (as the web app).
                const k = e.nativeEvent as { key: string; shiftKey?: boolean };
                if (k.key === 'Enter' && !k.shiftKey && Platform.OS === 'web') {
                  e.preventDefault();
                  if (canSend) onSend(draft, pictures);
                }
              }}
              style={[styles.input, { color: colors.text }, Platform.OS === 'web' && { height: inputHeight }]}
            />
            {voice.button}
            <Pressable
              onPress={() => onSend(draft, pictures)}
              disabled={!canSend}
              accessibilityRole="button"
              accessibilityLabel={t('common.send')}
              style={[styles.sq, { backgroundColor: colors.accent, opacity: canSend ? 1 : 0.4 }]}
            >
              <ArrowUp size={18} color={colors.onAccent} strokeWidth={2.2} />
            </Pressable>
          </>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  hints: { gap: 6, paddingHorizontal: 2, paddingTop: 2, paddingBottom: 8 },
  hint: { backgroundColor: Skin.card, borderRadius: round(12), paddingVertical: 7, paddingHorizontal: 11, maxWidth: 320 },
  hintText: { fontSize: 12.5, color: Skin.ink },
  box: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 5,
    borderRadius: round(22),
    backgroundColor: Skin.card,
    borderWidth: 2.5,
    borderColor: Skin.outline,
  },
  sq: { width: 40, height: 40, borderRadius: round(15), alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, maxHeight: 120, fontSize: 16, lineHeight: 22, paddingVertical: 8, paddingHorizontal: 4 },
});
