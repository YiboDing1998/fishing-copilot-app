import React from 'react';
import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '@/components/app/tab-bar';

// freezeOnBlur: a tab in the background does not re-render while another tab is open, so switching back and
// forth does not wait on screens nobody is looking at.
export default function TabLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, freezeOnBlur: true }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="map" />
      <Tabs.Screen name="community" />
      <Tabs.Screen name="me" />
    </Tabs>
  );
}
