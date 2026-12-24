import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { WebView } from 'react-native-webview';
import { Skin } from '@/theme';
import { serverUrl } from '@/services/api/client';

export type MapWebViewHandle = { run: (script: string) => void };
export type MapWebViewProps = {
  html: string;
  onMessage: (data: string) => void;
  /** The phone ended the page (too much memory): it has to be opened again. */
  onGone: () => void;
};

/** The map page (page.ts) in a web view; on the web preview, in a frame (MapWebView.web.tsx). */
export const MapWebView = forwardRef<MapWebViewHandle, MapWebViewProps>(function MapWebView({ html, onMessage, onGone }, ref) {
  const web = useRef<WebView<object>>(null);
  useImperativeHandle(ref, () => ({ run: (script) => web.current?.injectJavaScript(`${script}; true;`) }));
  const home = serverUrl('/') ?? '';
  return (
    <WebView
      ref={web}
      source={{ html, baseUrl: home }}
      originWhitelist={['*']}
      scrollEnabled={false}
      bounces={false}
      contentInsetAdjustmentBehavior="never"
      onMessage={(e) => onMessage(e.nativeEvent.data)}
      onContentProcessDidTerminate={onGone}
      onRenderProcessGone={onGone}
      // Links in the map's cards (official rules) open in the browser sheet, not over the map.
      onShouldStartLoadWithRequest={({ url }) => {
        if (url.split('#')[0] === home || url.startsWith('about:')) return true;
        if (/^https?:/.test(url)) void WebBrowser.openBrowserAsync(url);
        return false;
      }}
      style={styles.web}
    />
  );
});

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: Skin.page } });
