import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Camera } from 'lucide-react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { useTheme } from '@/theme';

type Props = {
  /** The photo and what lies over it; without one, the shutter and the way to the album. */
  children?: React.ReactNode;
  busy?: string;
  hint: string;
  album: string;
  onPick: (fromCamera: boolean) => void;
};

/** The big square a photo of the fish goes into (the web app's .pc-stage), on Log a catch and Identify a fish. */
export function PhotoStage({ children, busy, hint, album, onPick }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[styles.stage, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {children ?? (
        <>
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
            <Defs>
              <RadialGradient id="stage" cx="50%" cy="100%" r="95%">
                <Stop offset="0" stopColor={colors.iconTile} />
                <Stop offset="0.6" stopColor={colors.iconTile} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#stage)" />
          </Svg>
          <View style={styles.empty}>
            <Pressable
              onPress={() => onPick(true)}
              style={[styles.shutter, { borderColor: colors.text }]}
              accessibilityRole="button"
              accessibilityLabel={t('log.takePhoto')}
            >
              <View style={[styles.button, { backgroundColor: colors.text }]}>
                <Camera size={30} color={colors.background} />
              </View>
            </Pressable>
            <AppText tone="secondary" style={styles.hint}>
              {hint}
            </AppText>
            <Pressable onPress={() => onPick(false)} accessibilityRole="button" style={styles.album}>
              <AppText tone="accent" style={styles.albumText}>
                {album}
              </AppText>
            </Pressable>
          </View>
        </>
      )}
      {busy ? (
        <View style={styles.busy}>
          <AppText style={styles.busyText}>{busy}</AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { width: '100%', aspectRatio: 1, borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  shutter: { width: 84, height: 84, borderRadius: 42, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  button: { width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center' },
  hint: { fontSize: 14, lineHeight: 22, textAlign: 'center', maxWidth: 230 },
  album: { padding: 4 },
  albumText: { fontSize: 14, lineHeight: 21, fontWeight: '600' },
  busy: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(5,12,12,0.55)' },
  busyText: { fontSize: 14, color: '#E7EEEA' },
});
