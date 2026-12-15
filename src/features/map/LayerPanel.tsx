import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { SvgXml } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { mapboxToken } from '@/services/api/geo';
import { useTheme } from '@/theme';
import { layerPic } from './layer-pics';
import { BASES, LAYERS, type BaseMap, type Layers } from './map-types';

// [Mapbox thumbnail style, Esri service without a token] (map.js BASES and preview())
const THUMB: Record<BaseMap, [string, string]> = {
  streets: ['streets-v12', 'World_Street_Map'],
  satellite: ['satellite-streets-v12', 'World_Imagery'],
  night: ['dark-v11', 'Canvas/World_Dark_Gray_Base'],
};

function thumb(base: BaseMap, key: string, lat: number, lon: number, z: number) {
  const [style, esri] = THUMB[base];
  if (key) {
    return `https://api.mapbox.com/styles/v1/mapbox/${style}/static/${lon.toFixed(4)},${lat.toFixed(4)},${Math.max(z - 1, 0)}/120x120@2x?access_token=${key}&attribution=false&logo=false`;
  }
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const y = Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
  const s = Math.max(z - 13, 0);
  return `https://server.arcgisonline.com/ArcGIS/rest/services/${esri}/MapServer/tile/${Math.min(z, 13)}/${y >> s}/${x >> s}`;
}

type Props = {
  base: BaseMap;
  layers: Layers;
  at: { lat: number; lon: number };
  zoom: number;
  onChange: (next: { base: BaseMap; layers: Layers }) => void;
  onClose: () => void;
};

/** The Layers panel, floating under the layers button (map_layers.js open(), shell.css .map-panel): the base maps as
 *  pictures of the map here, then each layer with its picture and a switch. */
export function LayerPanel({ base, layers, at, zoom, onChange, onClose }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    void mapboxToken().then(setKey);
  }, []);
  const z = Math.round(Math.max(4, Math.min(zoom, 15)));
  return (
    <View
      style={[
        styles.panel,
        { top: insets.top + 12, width: Math.min(320, width - 74), maxHeight: height - insets.top - 140 },
      ]}
    >
      <ScrollView contentContainerStyle={styles.inner}>
        <View style={styles.head}>
          <AppText style={styles.headText}>{t('map.title')}</AppText>
          <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.close')}>
            <AppText style={[styles.x, { color: colors.muted }]}>×</AppText>
          </Pressable>
        </View>
        <AppText style={[styles.h3, { color: colors.muted }]}>{t('map.base')}</AppText>
        <View style={styles.bases}>
          {BASES.map((k) => {
            const on = base === k;
            return (
              <Pressable key={k} onPress={() => onChange({ base: k, layers })} style={styles.base} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                <View style={[styles.baseImg, { borderColor: on ? colors.accent : 'transparent' }]}>
                  {key !== null ? <Image source={{ uri: thumb(k, key, at.lat, at.lon, z) }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                </View>
                <AppText style={[styles.baseText, on && { color: colors.accent, fontWeight: '600' }]}>{t(`map.bases.${k}`)}</AppText>
              </Pressable>
            );
          })}
        </View>
        <AppText style={[styles.h3, { color: colors.muted }]}>{t('map.layerList')}</AppText>
        {LAYERS.map((k) => (
          <Pressable
            key={k}
            onPress={() => onChange({ base, layers: { ...layers, [k]: !layers[k] } })}
            style={styles.layer}
            accessibilityRole="switch"
            accessibilityState={{ checked: layers[k] }}
          >
            <View style={styles.pic}>
              <SvgXml xml={layerPic(k)} width={44} height={44} />
            </View>
            <AppText style={styles.layerText}>{t(`map.layer.${k}`)}</AppText>
            {/* shell.css .map-toggle */}
            <View style={[styles.toggle, { backgroundColor: layers[k] ? colors.accent : '#3a4d4a' }]}>
              <View style={[styles.knob, layers[k] && styles.knobOn]} />
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    right: 62,
    zIndex: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(18,30,29,.97)',
    boxShadow: '0 18px 50px rgba(0,0,0,.5)',
  },
  inner: { paddingTop: 14, paddingHorizontal: 14, paddingBottom: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  headText: { fontSize: 16, fontWeight: '700' },
  x: { fontSize: 24, lineHeight: 26, paddingHorizontal: 4 },
  h3: { marginTop: 12, marginBottom: 8, fontSize: 12.5, fontWeight: '600' },
  bases: { flexDirection: 'row', gap: 8 },
  base: { flex: 1, alignItems: 'center', gap: 5 },
  baseImg: { width: '100%', aspectRatio: 1, borderRadius: 12, borderWidth: 2, overflow: 'hidden', backgroundColor: '#24403c' },
  baseText: { fontSize: 12.5 },
  layer: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  pic: { width: 44, height: 44, borderRadius: 12, overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,.25)' },
  layerText: { flex: 1, fontSize: 14.5 },
  toggle: { width: 42, height: 25, borderRadius: 999 },
  knob: { position: 'absolute', top: 3, left: 3, width: 19, height: 19, borderRadius: 10, backgroundColor: '#fff' },
  knobOn: { left: 20 },
});
