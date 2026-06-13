import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase environment variables. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env',
  );
}

/**
 * Cookie-based Supabase client (@supabase/ssr).
 * PKCE code verifier is stored in cookies so it survives the OAuth redirect.
 * Do not pass custom auth.storage — SSR handles cookies automatically.
 */
export const supabase: SupabaseClient = createBrowserClient(supabaseUrl, supabaseAnonKey, {
  isSingleton: true,
  cookieOptions: {
    path: '/',
    sameSite: 'lax',
    secure: typeof window !== 'undefined' && window.location.protocol === 'https:',
  },
});

export function getSupabaseProjectUrl(): string {
  return supabaseUrl;
}

export function getSupabaseAuthCallbackUrl(): string {
  return `${supabaseUrl}/auth/v1/callback`;
}

export async function validateSupabaseConnection(): Promise<{ ok: boolean; error?: string }> {
  if (!supabaseUrl?.includes('supabase.co')) {
    return { ok: false, error: 'VITE_SUPABASE_URL does not look like a valid Supabase project URL.' };
  }
  if (supabaseAnonKey.split('.').length !== 3) {
    return { ok: false, error: 'VITE_SUPABASE_ANON_KEY does not look like a valid JWT.' };
  }

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/health`, {
      headers: { apikey: supabaseAnonKey },
    });
    if (!res.ok) {
      return { ok: false, error: `Supabase auth service returned ${res.status}. Check URL and anon key.` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Cannot reach Supabase. Check your network and project URL.' };
  }
}
