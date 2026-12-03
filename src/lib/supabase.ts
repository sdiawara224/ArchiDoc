import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);

// Les inscriptions publiques sont désactivées par défaut : les accès sont créés par un administrateur.
export const isPublicSignupEnabled = (import.meta.env.VITE_ALLOW_SIGNUP as string | undefined) === "true";

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export const SUPABASE_PROJECT_URL = url ?? "";

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error("Supabase n’est pas configuré.");
  return supabase;
}