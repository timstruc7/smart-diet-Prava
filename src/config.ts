// Supabase project for shared accounts (same login on phone and computer).
// The anon key is meant to be public: row-level security in supabase/schema.sql keeps each user's data private.
// Leave both empty to keep accounts on the device only.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';
export const CLOUD = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
