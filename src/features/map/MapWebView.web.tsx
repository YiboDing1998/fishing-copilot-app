import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { MapWebViewHandle, MapWebViewProps } from './MapWebView';

/** The web preview: react-native-webview has no web version, so the same page runs in a frame of its own. */
export const MapWebView = forwardRef<MapWebViewHandle, MapWebViewProps>(function MapWebView({ html, onMessage }, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  useImperativeHandle(ref, () => ({
    run: (script) => (frame.current?.contentWindow as (Window & { eval: (s: string) => void }) | null)?.eval(script),
  }));
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && typeof e.data === 'string') onMessage(e.data);
    };
    window.addEventListener('message', hear);
    return () => window.removeEventListener('message', hear);
  }, [onMessage]);
  const wired = html.replace('<head>', "<head><script>window.ReactNativeWebView={postMessage:m=>parent.postMessage(m,'*')}</script>");
  return <iframe ref={frame} srcDoc={wired} title="map" style={{ border: 0, width: '100%', height: '100%' }} />;
});
