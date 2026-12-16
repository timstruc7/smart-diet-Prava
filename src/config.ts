// Supabase project for shared accounts (same login on phone and computer).
// The anon key is meant to be public: row-level security in supabase/schema.sql keeps each user's data private.
// Set both to '' to keep accounts on the device only.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://mobzuthgdtdxxevkidvx.supabase.co';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_L3v6fwM04juoxD5MQRn8QQ_q4PI7Q_l';
export const CLOUD = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
