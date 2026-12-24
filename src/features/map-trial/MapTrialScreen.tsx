import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { NavHeader } from '@/components/ui/nav-header';
import { currentLanguage } from '@/i18n';
import { ApiError, request, serverUrl } from '@/services/api/client';
import { MAP_READS, trialPage, type TrialMessage } from './page';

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

  const web = useRef<WebView<object>>(null);
  /** Asks the server for the page, with the app's session (page.ts says why). */
  const answer = async (id: number, path: string) => {
    const [status, data] = MAP_READS.test(path)
      ? await request<unknown>(path).then(
          (d) => [200, d] as const,
          (e: unknown) => [(e instanceof ApiError && e.status) || 503, { error: e instanceof Error ? e.message : '' }] as const,
        )
      : ([403, { error: '' }] as const);
    web.current?.injectJavaScript(`trialAnswer(${id}, ${status}, ${JSON.stringify(data)}); true;`);
  };

  const onMessage = (e: WebViewMessageEvent) => {
    const m = JSON.parse(e.nativeEvent.data) as TrialMessage;
    if (m.kind === 'ask') void answer(m.id, m.path);
    else if (m.kind === 'ready') setSeconds(m.seconds);
    else if (m.kind === 'fps') setFps(m.fps);
    else if (m.kind === 'signin') setSignedIn(m.ok);
    else if (m.kind === 'failed') setFailed(m.reason);
    else if (m.kind === 'plan') router.push({ pathname: '/spot/[id]', params: { id: m.id } });
    else router.push({ pathname: '/post/[id]', params: { id: m.id } });
  };

  const facts = [
    failed ? t('mapTrial.failed', { reason: failed }) : '',
    seconds != null ? t('mapTrial.opened', { seconds: seconds.toFixed(1) }) : failed ? '' : t('mapTrial.opening'),
    fps == null ? '' : t('mapTrial.fps', { fps }),
    signedIn == null ? '' : t(signedIn ? 'mapTrial.signedIn' : 'mapTrial.signedOut'),
    restarts ? t('mapTrial.restarts', { times: restarts }) : '',
  ];
  return (
    <View style={styles.root}>
      <NavHeader title={t('mapTrial.title')} subtitle={facts.filter(Boolean).join(' · ')} />
      <WebView
        key={restarts}
        ref={web}
        source={source}
        originWhitelist={['*']}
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
