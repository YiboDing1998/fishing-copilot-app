import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Search, Waves } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { currentLanguage } from '@/i18n';
import { mapboxToken } from '@/services/api/geo';
import { useTheme } from '@/theme';

/** A place found by the search: its name, where it is, the point, and whether it is water. */
export type Found = { name: string; where: string; lat: number; lon: number; water?: boolean };

type Nominatim = { name?: string; display_name: string; lat: string; lon: string; category?: string; class?: string };
type MapboxFeature = { properties?: { name?: string; place_formatted?: string }; geometry: { coordinates: [number, number] } };

/**
 * Search a lake, river or town (owner 12/10, the web app's map.js search): OpenStreetMap's water first (Mapbox's
 * geocoder hardly knows lakes), then Mapbox's places near the map's middle. Waits until typing stops (OpenStreetMap
 * allows one search a second).
 */
export function MapSearch({ near, onPick }: { near: { lat: number; lon: number }; onPick: (f: Found) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Found[] | null>(null);
  const asked = useRef(0);

  const find = async (text: string) => {
    const n = ++asked.current;
    const zh = currentLanguage() === 'zh';
    const key = await mapboxToken();
    const osm = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=us&limit=6&accept-language=${zh ? 'zh,en' : 'en'}&q=${encodeURIComponent(text)}`;
    const mb = key
      ? `https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(text)}&limit=6&country=us&language=${zh ? 'zh' : 'en'}&proximity=${near.lon.toFixed(3)},${near.lat.toFixed(3)}&access_token=${key}`
      : '';
    const [water, places] = await Promise.all([
      fetch(osm)
        .then((r) => r.json() as Promise<Nominatim[]>)
        .catch(() => [] as Nominatim[]),
      mb
        ? fetch(mb)
            .then((r) => r.json() as Promise<{ features?: MapboxFeature[] }>)
            .then((d) => d.features ?? [])
            .catch(() => [] as MapboxFeature[])
        : Promise.resolve([] as MapboxFeature[]),
    ]);
    if (n !== asked.current) return;
    const WATER = /^(water|natural|waterway|leisure)$/;
    setRows(
      [
        ...water
          .filter((w) => WATER.test(w.category || w.class || ''))
          .map((w) => ({
            name: w.name || w.display_name.split(',')[0],
            where: w.display_name.split(',').slice(1, 3).join(',').trim(),
            lat: +w.lat,
            lon: +w.lon,
            water: true,
          })),
        ...places.map((f) => ({
          name: f.properties?.name ?? '',
          where: f.properties?.place_formatted ?? '',
          lon: f.geometry.coordinates[0],
          lat: f.geometry.coordinates[1],
        })),
      ].slice(0, 8),
    );
  };

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const type = (text: string) => {
    setQ(text);
    if (timer.current) clearTimeout(timer.current);
    if (text.trim().length < 2) {
      setRows(null);
      return;
    }
    timer.current = setTimeout(() => void find(text.trim()), 450);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityLabel={t('map.search')} style={styles.btn}>
          <Search size={20} color="#fff" />
        </Pressable>
        {open ? (
          <TextInput
            value={q}
            onChangeText={type}
            autoFocus
            placeholder={t('map.searchPh')}
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            onSubmitEditing={() => void find(q.trim())}
            style={[styles.input, { color: colors.text }]}
          />
        ) : null}
      </View>
      {open && rows ? (
        <View style={styles.list}>
          {rows.length ? (
            rows.map((r, i) => (
              <Pressable
                key={i}
                onPress={() => {
                  onPick(r);
                  setQ(r.name);
                  setRows(null);
                  setOpen(false);
                }}
                style={[styles.item, i > 0 && styles.line]}
              >
                <View style={styles.name}>
                  {r.water ? <Waves size={14} color="#8FC7FF" /> : null}
                  <AppText numberOfLines={1} style={styles.nameText}>
                    {r.name}
                  </AppText>
                </View>
                <AppText numberOfLines={1} tone="secondary" style={styles.where}>
                  {r.where}
                </AppText>
              </Pressable>
            ))
          ) : (
            <AppText tone="secondary" style={styles.none}>
              {t('map.nothingFound')}
            </AppText>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 72, zIndex: 7 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  btn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16,28,27,0.9)',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  input: { flex: 1, height: 44, borderRadius: 22, paddingHorizontal: 16, fontSize: 16, backgroundColor: 'rgba(16,28,27,0.95)' },
  list: { marginLeft: 50, marginTop: 8, maxWidth: 320, borderRadius: 14, overflow: 'hidden', backgroundColor: 'rgba(15,25,24,0.98)' },
  item: { paddingVertical: 10, paddingHorizontal: 14, gap: 2 },
  line: { borderTopWidth: 1, borderTopColor: '#1C2F2C' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nameText: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  where: { fontSize: 12 },
  none: { padding: 14, fontSize: 13 },
});
