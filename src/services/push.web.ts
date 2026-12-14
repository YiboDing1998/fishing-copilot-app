import { pushApi } from '@/services/api/push';

// The web preview uses standard Web Push, like the web app (web/static/push.js), with the worker in public/sw.js.
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext;

export function blocker(): string | null {
  if (!supported()) return 'push.unsupported';
  if (Notification.permission === 'denied') return 'push.blocked';
  return null;
}

async function current(): Promise<PushSubscription | null> {
  if (!supported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

export async function isOn(): Promise<boolean> {
  return !!(await current()) && Notification.permission === 'granted';
}

function urlKey(key: string): Uint8Array<ArrayBuffer> {
  const raw = atob((key + '='.repeat((4 - (key.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function turnOn(): Promise<void> {
  const why = blocker();
  if (why) throw new Error(why);
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('push.denied');
  await navigator.serviceWorker.register('/sw.js');
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlKey(await pushApi.webKey()) }));
  await pushApi.webSubscribe(sub.toJSON());
}

export async function turnOff(): Promise<void> {
  const sub = await current();
  if (!sub) return;
  await pushApi.webUnsubscribe(sub.endpoint);
  await sub.unsubscribe();
}

export async function sync(): Promise<void> {
  const sub = await current();
  if (sub && Notification.permission === 'granted') await pushApi.webSubscribe(sub.toJSON());
}

/** Tapped notifications: the worker posts the link to an open page, or opens "/#/c/<id>" (read here at start). */
export function onOpen(open: (link: string) => void): () => void {
  if (location.hash.startsWith('#/')) {
    open(location.hash);
    history.replaceState(null, '', location.pathname);
  }
  if (!('serviceWorker' in navigator)) return () => {};
  const listen = (e: MessageEvent<{ type?: string; url?: string }>) => {
    if (e.data?.type === 'fc-open') open(e.data.url ?? '');
  };
  navigator.serviceWorker.addEventListener('message', listen);
  return () => navigator.serviceWorker.removeEventListener('message', listen);
}
