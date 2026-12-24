import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { NavHeader } from '@/components/ui/nav-header';
import { currentLanguage } from '@/i18n';
import { serverUrl } from '@/services/api/client';
import { trialPage, type TrialMessage } from './page';

/** The trial map (page.ts) full screen, with what it measured in the header. Removed once the map is decided. */
export function MapTrialScreen() {
  const { t } = useTranslation();
  const home = serverUrl('/') ?? '';
  const source = useMemo(() => ({ html: trialPage(currentLanguage()), baseUrl: home }), [home]);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [fps, setFps] = useState<number | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // iOS ends a web page that uses too much memory; the trial opens it again and counts.
  const [restarts, setRestarts] = useState(0);

  const onMessage = (e: WebViewMessageEvent) => {
    const m = JSON.parse(e.nativeEvent.data) as TrialMessage;
    if (m.kind === 'ready') setSeconds(m.seconds);
    else if (m.kind === 'fps') setFps(m.fps);
    else if (m.kind === 'signin') setSignedIn(m.ok);
    else if (m.kind === 'failed') setFailed(m.reason);
    else if (m.kind === 'plan') router.push({ pathname: '/spot/[id]', params: { id: m.id } });
    else router.push({ pathname: '/post/[id]', params: { id: m.id } });
  };

  const facts = [
    failed ? t('mapTrial.failed', { reason: failed }) : seconds == null ? t('mapTrial.opening') : t('mapTrial.opened', { seconds: seconds.toFixed(1) }),
    fps == null ? '' : t('mapTrial.fps', { fps }),
    signedIn == null ? '' : t(signedIn ? 'mapTrial.signedIn' : 'mapTrial.signedOut'),
    restarts ? t('mapTrial.restarts', { times: restarts }) : '',
  ];
  return (
    <View style={styles.root}>
      <NavHeader title={t('mapTrial.title')} subtitle={facts.filter(Boolean).join(' · ')} />
      <WebView
        key={restarts}
        source={source}
        originWhitelist={['*']}
        // The page asks the server with the app's session. Incognito: the web view keeps no copy of it after closing.
        sharedCookiesEnabled
        incognito
        scrollEnabled={false}
        bounces={false}
        onMessage={onMessage}
        onError={(e) => setFailed(e.nativeEvent.description)}
        onContentProcessDidTerminate={() => {
          setSeconds(null);
          setRestarts((n) => n + 1);
        }}
        // Links in the map's cards (official rules) open in the browser sheet, not over the map.
        onShouldStartLoadWithRequest={({ url }) => {
          if (url === home || url === 'about:blank') return true;
          if (/^https?:/.test(url)) void WebBrowser.openBrowserAsync(url);
          return false;
        }}
        style={styles.map}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B1314' },
  map: { flex: 1, backgroundColor: '#0B1314' },
});
