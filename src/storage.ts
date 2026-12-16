import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import type { Allergen, ScanRecord, User } from './types';
import { CLOUD } from './config';
import { authError, sb } from './cloud';

// Shown instead of an error, e.g. "check your e-mail".
export class Notice extends Error {}

export const SESSION_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

// Secure values (session, API key) live in the Keychain / Keystore; web falls back to AsyncStorage.
const secure = {
  async get(k: string) {
    if (Platform.OS === 'web') return AsyncStorage.getItem(k);
    return SecureStore.getItemAsync(k);
  },
  async set(k: string, v: string) {
    if (Platform.OS === 'web') return AsyncStorage.setItem(k, v);
    return SecureStore.setItemAsync(k, v);
  },
  async del(k: string) {
    if (Platform.OS === 'web') return AsyncStorage.removeItem(k);
    return SecureStore.deleteItemAsync(k);
  },
};

async function readJSON<T>(k: string, fallback: T): Promise<T> {
  try {
    const v = await AsyncStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
const writeJSON = (k: string, v: unknown) => AsyncStorage.setItem(k, JSON.stringify(v));

// ---------- accounts ----------
interface StoredUser extends User {
  salt: string;
  hash: string;
}

const hash = (salt: string, pw: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pw}`);

const norm = (e: string) => e.trim().toLowerCase();

export async function register(name: string, email: string, password: string): Promise<User> {
  if (CLOUD) {
    const { data, error } = await sb().auth.signUp({ email: norm(email), password, options: { data: { name: name.trim() } } });
    if (error) throw authError(error);
    if (!data.session) throw new Notice('Poslali smo ti e-pošto. Potrdi e-naslov s povezavo v njej, nato se prijavi.');
    await AsyncStorage.setItem('sd.loginAt', String(Date.now()));
    return { name: name.trim(), email: norm(email), id: data.user?.id };
  }
  const users = await readJSON<Record<string, StoredUser>>('sd.users', {});
  const key = norm(email);
  if (users[key]) throw new Error('Račun s tem e-naslovom že obstaja.');
  const salt = Crypto.randomUUID();
  users[key] = { name: name.trim(), email: key, salt, hash: await hash(salt, password) };
  await writeJSON('sd.users', users);
  return startSession(users[key]);
}

export async function login(email: string, password: string): Promise<User> {
  if (CLOUD) {
    const { data, error } = await sb().auth.signInWithPassword({ email: norm(email), password });
    if (error) throw authError(error);
    await AsyncStorage.setItem('sd.loginAt', String(Date.now()));
    return { name: data.user.user_metadata?.name || norm(email).split('@')[0], email: norm(email), id: data.user.id };
  }
  const users = await readJSON<Record<string, StoredUser>>('sd.users', {});
  const u = users[norm(email)];
  if (!u || (await hash(u.salt, password)) !== u.hash) throw new Error('Napačen e-naslov ali geslo.');
  return startSession(u);
}

async function startSession(u: StoredUser): Promise<User> {
  const s = { email: u.email, name: u.name, expires: Date.now() + SESSION_DAYS * DAY };
  await secure.set('sd.session', JSON.stringify(s));
  return { name: u.name, email: u.email };
}

export async function currentSession(): Promise<(User & { expires: number }) | null> {
  try {
    if (CLOUD) {
      const { data } = await sb().auth.getSession();
      const u = data.session?.user;
      const at = Number(await AsyncStorage.getItem('sd.loginAt')) || 0;
      if (!u) return null;
      // A login lasts 30 days, then the user signs in again.
      if (!at || at + SESSION_DAYS * DAY < Date.now()) {
        await logout();
        return null;
      }
      const email = (u.email || '').toLowerCase();
      return { id: u.id, email, name: u.user_metadata?.name || email.split('@')[0], expires: at + SESSION_DAYS * DAY };
    }
    const raw = await secure.get('sd.session');
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s.expires || s.expires < Date.now()) {
      await secure.del('sd.session');
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

export async function logout() {
  if (CLOUD) {
    await AsyncStorage.removeItem('sd.loginAt');
    await sb().auth.signOut().catch(() => {});
    return;
  }
  await secure.del('sd.session');
}

// ---------- per-user data ----------
const k = (email: string, what: string) => `sd.${what}.${email}`;

export const loadAllergens = (email: string) => readJSON<Allergen[] | null>(k(email, 'allergens'), null);
export const saveAllergens = (email: string, a: Allergen[]) => writeJSON(k(email, 'allergens'), a);

export const loadHistory = (email: string) => readJSON<ScanRecord[]>(k(email, 'history'), []);
export const saveHistory = (email: string, h: ScanRecord[]) => writeJSON(k(email, 'history'), h.slice(0, 300));

export const loadSaved = (email: string) => readJSON<ScanRecord[]>(k(email, 'saved'), []);
export const saveSaved = (email: string, s: ScanRecord[]) => writeJSON(k(email, 'saved'), s);

export const getApiKey = () => secure.get('sd.anthropicKey');
export const setApiKey = (v: string) => (v ? secure.set('sd.anthropicKey', v.trim()) : secure.del('sd.anthropicKey'));
