import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { sb } from './cloud';

// ---------- glasses of water today (kept on this device) ----------
const today = () => new Date().toISOString().slice(0, 10);
const key = (email: string) => `sd.water.${email.toLowerCase()}`;

export async function loadWater(email: string): Promise<number> {
  try {
    const j = JSON.parse((await AsyncStorage.getItem(key(email))) || '{}');
    return j.day === today() ? Number(j.n) || 0 : 0;
  } catch {
    return 0;
  }
}

export const saveWater = (email: string, n: number) => AsyncStorage.setItem(key(email), JSON.stringify({ day: today(), n }));

// ---------- reminder notifications (Web Push) ----------
export interface Reminder { every: number; from: number; to: number }
const RKEY = 'sd.waterReminder';

const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';

export function pushSupport(): 'ok' | 'install' | 'no' {
  if (!isWeb || !('serviceWorker' in navigator)) return 'no';
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  // On iPhone, notifications only work for the app added to the home screen.
  if (ios && !standalone) return 'install';
  if (!('PushManager' in window) || !('Notification' in window)) return ios ? 'install' : 'no';
  return 'ok';
}

export async function getReminder(): Promise<Reminder | null> {
  try { return JSON.parse((await AsyncStorage.getItem(RKEY)) || 'null'); } catch { return null; }
}

function b64ToBytes(b64: string): Uint8Array {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

// Must be called straight from a tap (the browser only asks for permission then).
export async function enableReminder(r: Reminder): Promise<void> {
  const support = pushSupport();
  if (support === 'install') throw new Error('Na iPhonu obvestila delujejo samo, če aplikacijo dodaš na začetni zaslon (Safari → Deli → Dodaj na začetni zaslon).');
  if (support === 'no') throw new Error('Ta brskalnik ne podpira obvestil.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Obvestila so izklopljena. Vklopi jih v Nastavitve → Obvestila → Smart Diet.');
  const reg = await navigator.serviceWorker.ready;
  const { data, error } = await sb().functions.invoke<{ publicKey: string }>('water-push', { method: 'GET' });
  if (error || !data?.publicKey) throw new Error('Opomnik na strežniku še ni nastavljen.');
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(data.publicKey) as BufferSource });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Ljubljana';
  const { error: e2 } = await sb().from('push_subs').upsert({
    endpoint: sub.endpoint, sub: sub.toJSON(), every_h: r.every, from_h: r.from, to_h: r.to, tz,
  });
  if (e2) throw new Error('Opomnika ni bilo mogoče shraniti. Poskusi znova.');
  await AsyncStorage.setItem(RKEY, JSON.stringify(r));
}

export async function disableReminder(): Promise<void> {
  await AsyncStorage.removeItem(RKEY);
  if (!isWeb || !('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await sb().from('push_subs').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe().catch(() => {});
  }
}

export async function testReminder(): Promise<number> {
  const { data, error } = await sb().functions.invoke<{ sent: number }>('water-push', { body: { test: true } });
  if (error) throw new Error('Testno obvestilo ni uspelo.');
  return data?.sent ?? 0;
}
