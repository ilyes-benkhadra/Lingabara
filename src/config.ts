/**
 * Address and public key of the Supabase project. This key is meant to be visible in the app:
 * the database rules (supabase/ folder) are what protects each person's data.
 * Never put a secret or "service_role" key here.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://nwwmhrsptlqiwrqtmisz.supabase.co';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? 'sb_publishable_e-ySiQAVuGBycQGJCfaNYQ_PLqTKyCZ';
