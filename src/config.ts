/**
 * Adresse et clé publique du projet Supabase. Cette clé est faite pour être visible dans l'app :
 * ce sont les règles de la base (dossier supabase/) qui protègent les données de chacun.
 * Ne jamais mettre ici une clé secrète ou « service_role ».
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://nwwmhrsptlqiwrqtmisz.supabase.co';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? 'sb_publishable_e-ySiQAVuGBycQGJCfaNYQ_PLqTKyCZ';
