import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config';
import type { Allergen, ScanRecord } from './types';

let client: SupabaseClient | null = null;
export function sb(): SupabaseClient {
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: Platform.OS === 'web' },
    });
  }
  return client;
}

export function authError(e: unknown): Error {
  const m = (e as { message?: string })?.message || '';
  if (/invalid login credentials/i.test(m)) return new Error('Napačen e-naslov ali geslo.');
  if (/already registered|already exists/i.test(m)) return new Error('Račun s tem e-naslovom že obstaja. Prijavi se.');
  if (/email not confirmed/i.test(m)) return new Error('Najprej potrdi e-naslov s povezavo, ki smo ti jo poslali po e-pošti.');
  if (/password/i.test(m) && /6|short|weak/i.test(m)) return new Error('Geslo je prešibko (vsaj 6 znakov).');
  if (/rate limit|too many/i.test(m)) return new Error('Preveč poskusov. Počakaj minuto in poskusi znova.');
  if (/fetch|network/i.test(m)) return new Error('Ni povezave s strežnikom. Preveri internet.');
  return new Error(m || 'Napaka pri prijavi.');
}

export interface CloudData {
  allergens: Allergen[] | null;
  history: ScanRecord[];
  saved: ScanRecord[];
  updated_at?: string;
}

// One row per user in table "user_data" (see supabase/schema.sql).
export async function pull(userId: string): Promise<CloudData | null> {
  const { data, error } = await sb().from('user_data').select('allergens, history, saved, updated_at').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data ? { allergens: data.allergens ?? null, history: data.history ?? [], saved: data.saved ?? [], updated_at: data.updated_at } : null;
}

export async function push(userId: string, d: CloudData): Promise<void> {
  const { error } = await sb().from('user_data').upsert({
    user_id: userId,
    allergens: d.allergens,
    history: d.history.slice(0, 300),
    saved: d.saved,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}
