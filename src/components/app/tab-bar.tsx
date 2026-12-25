import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { BlurView } from 'expo-blur';
import { Earth, MessagesSquare, User } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { TAB_BAR_HEIGHT, tabBarBottom } from '@/components/ui/tab-bar-space';
import { EchoAvatar } from '@/features/echo/EchoAvatar';
import { useTheme, withAlpha } from '@/theme';

// Echo's tab shows Echo's own face; the others a line icon (Jimmy, 2026-12-25: a globe for the map, not two people
// for the community, Echo's character first).
const TABS = {
  index: { icon: null, label: 'tabs.echo' },
  map: { icon: Earth, label: 'tabs.map' },
  community: { icon: MessagesSquare, label: 'tabs.community' },
  me: { icon: User, label: 'tabs.me' },
} as const;
const FACE = 30;

const HEIGHT = TAB_BAR_HEIGHT;
const PAD = 6;
// A quick spring with a small bounce at the end. Bounded by time and damping ratio, so a long jump (Echo -> Me)
// bounces about as little as a short one (the first spring overshot far on long jumps, live 12/12).
const SLIDE = { duration: 420, dampingRatio: 0.72 };

/**
 * Bottom tabs: Echo (the copilot), Map, Community, Me. A floating frosted-glass pill with icons only; the open tab
 * sits in a darker inner pill that slides between tabs.
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors, resolvedMode } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => r.name in TABS);
  const active = routes.findIndex((r) => r.key === state.routes[state.index]?.key);
  const [width, setWidth] = useState(0);
  const slot = width ? (width - PAD * 2) / routes.length : 0;
  const x = useSharedValue(0);
  const target = useRef({ index: -1, slot: 0 });
  // The pill starts moving on the tap itself (UI thread), not after the next screen has rendered: opening a
  // heavy tab (the map) kept the JS thread busy and the pill lagged behind the finger.
  const slideTo = (index: number) => {
    if (!slot || (target.current.index === index && target.current.slot === slot)) return;
    // First placement, or the bar changed width: jump there; a tab change: slide.
    x.value = target.current.slot === slot ? withSpring(index * slot, SLIDE) : index * slot;
    target.current = { index, slot };
  };
  // Also follow tab changes that do not come from a tap here (a link that opens another tab).
  useEffect(() => slideTo(active));
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const dark = resolvedMode === 'dark';

  return (
    // Two layers: the outer one casts the shadow, the inner one clips the glass to the pill shape.
    <View style={[styles.float, { bottom: tabBarBottom(insets.bottom), shadowOpacity: dark ? 0.45 : 0.12 }]}>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={[styles.bar, { borderColor: dark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(10, 30, 20, 0.08)' }]}
      >
        <BlurView
          intensity={dark ? 40 : 60}
          tint={dark ? 'dark' : 'light'}
          // Android draws no blur without this method; there the tint below carries the look.
          experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colors.surfaceRaised, dark ? 0.45 : 0.55) }]} />
        {slot && active >= 0 ? (
          <Animated.View
            style={[styles.pill, { width: slot, backgroundColor: dark ? withAlpha(colors.background, 0.78) : 'rgba(255, 255, 255, 0.9)' }, pill]}
          />
        ) : null}
        {routes.map((route, index) => {
          const tab = TABS[route.name as keyof typeof TABS];
          const focused = index === active;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (focused || event.defaultPrevented) return;
            slideTo(index);
            navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={t(tab.label)}
              style={styles.item}
            >
              <TabIcon icon={tab.icon} focused={focused} color={focused ? colors.accentText : colors.text} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A tab's icon: dips and pops back with a bounce when its tab opens. Echo's face gets a ring in the open tab's colour. */
function TabIcon({ icon: Icon, focused, color }: { icon: (typeof TABS)[keyof typeof TABS]['icon']; focused: boolean; color: string }) {
  const scale = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (focused) scale.value = withSequence(withTiming(0.82, { duration: 90 }), withSpring(1, { duration: 450, dampingRatio: 0.45 }));
  }, [focused, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      {Icon ? (
        <Icon size={24} color={color} strokeWidth={focused ? 2.2 : 1.8} />
      ) : (
        <View style={[styles.face, { borderColor: focused ? color : 'transparent' }]}>
          <EchoAvatar size={FACE} />
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  float: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: HEIGHT / 2,
    shadowColor: '#000',
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  bar: {
    height: HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PAD,
    borderRadius: HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  pill: { position: 'absolute', left: PAD, top: PAD, bottom: PAD, borderRadius: (HEIGHT - PAD * 2) / 2 },
  item: { flex: 1, height: HEIGHT, alignItems: 'center', justifyContent: 'center' },
  face: { borderWidth: 2, borderRadius: FACE / 2 + 4, padding: 2 },
});
