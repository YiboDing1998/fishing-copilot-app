import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Ellipse } from 'react-native-svg';
import { useTheme } from './provider';
import { Skin } from './skin';

/** A whole page: the theme's background, and on our own pages what the chosen look has behind it (a sky, the lake). */
export function Backdrop({ style, children }: { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const { colors } = useTheme();
  const behind = colors.background === Skin.page ? Skin.backdrop : undefined;
  return (
    <View style={[{ backgroundColor: colors.background }, style]}>
      {behind === 'lake' ? (
        <View style={StyleSheet.absoluteFill}>
          <Image source={require('../../assets/sample-lake.webp')} style={StyleSheet.absoluteFill} contentFit="cover" />
          <View style={[StyleSheet.absoluteFill, styles.dim]} />
        </View>
      ) : behind ? (
        <LinearGradient colors={behind} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
      ) : null}
      {children}
    </View>
  );
}

/** The depth lines of a lake, behind the big answer. */
export function Contours() {
  if (!Skin.contours) return null;
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 360 200" preserveAspectRatio="xMaxYMid slice">
      {[24, 50, 78, 108, 140, 174, 210].map((r) => (
        <Ellipse
          key={r}
          cx={290}
          cy={70}
          rx={r * 1.35}
          ry={r}
          rotation={-24}
          originX={290}
          originY={70}
          fill="none"
          stroke={Skin.onMain}
          strokeOpacity={0.18}
        />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({ dim: { backgroundColor: 'rgba(15, 13, 34, 0.6)' } });
