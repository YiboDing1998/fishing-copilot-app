const KEY = 'guest-device-id';

/** The web preview has no secure storage: the number stays in this browser (see device-id.ts). */
export async function deviceId(): Promise<string> {
  const known = localStorage.getItem(KEY);
  if (known) return known;
  const made = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');
  localStorage.setItem(KEY, made);
  return made;
}
