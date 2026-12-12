import React, { useEffect } from 'react';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '@/components/app/tab-bar';

// freezeOnBlur: a tab in the background does not re-render while another tab is open, so switching back and
// forth does not wait on screens nobody is looking at.
export default function TabLayout() {
  useEffect(() => {
    // The map is the heaviest tab: the native map view starts its engine, tiles and pins when it mounts. It is mounted
    // hidden shortly after start, once the first screen is up, so the first tap on Map shows it at once instead of
    // freezing while it builds (Jimmy, 2026-12-12). Tabs stay mounted after that.
    const id = setTimeout(() => router.prefetch('/map'), 1500);
    return () => clearTimeout(id);
  }, []);
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, freezeOnBlur: true }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="map" />
      <Tabs.Screen name="community" />
      <Tabs.Screen name="me" />
    </Tabs>
  );
}
