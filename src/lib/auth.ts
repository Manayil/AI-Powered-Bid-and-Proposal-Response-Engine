import { supabase, getSupabaseAuthCallbackUrl, validateSupabaseConnection } from './supabase';
import type { Session, User } from '@supabase/supabase-js';

/** App OAuth redirect — add to Supabase → Auth → URL Configuration → Redirect URLs */
export function getAuthRedirectUrl(): string {
  return `${window.location.origin}/auth/callback`;
}

export async function signInWithGoogle(): Promise<{ error: string | null }> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: getAuthRedirectUrl(),
      skipBrowserRedirect: false,
      queryParams: {
        access_type: 'online',
        prompt: 'select_account',
      },
    },
  });

  if (error) {
    return { error: formatOAuthError(error.message) };
  }

  if (data?.url) {
    window.location.assign(data.url);
  }

  return { error: null };
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<{ error: string | null; session: Session | null }> {
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedEmail || !password) {
    return { error: 'Email and password are required.', session: null };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (error) {
    return { error: formatEmailAuthError(error.message), session: null };
  }

  return { error: null, session: data.session };
}

export async function signUpWithEmail(
  email: string,
  password: string,
): Promise<{ error: string | null; user: User | null; needsConfirmation: boolean }> {
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedEmail || !password) {
    return { error: 'Email and password are required.', user: null, needsConfirmation: false };
  }

  if (password.length < 6) {
    return { error: 'Password must be at least 6 characters.', user: null, needsConfirmation: false };
  }

  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
    },
  });

  if (error) {
    return { error: error.message, user: null, needsConfirmation: false };
  }

  const needsConfirmation = !data.session && !!data.user && !data.user.confirmed_at;

  return {
    error: null,
    user: data.user,
    needsConfirmation,
  };
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}

/**
 * Completes OAuth on /auth/callback.
 * Uses cookie-stored PKCE verifier via @supabase/ssr — do NOT call exchangeCodeForSession manually
 * (detectSessionInUrl handles it; manual exchange causes "PKCE code verifier not found").
 */
export async function completeOAuthCallback(): Promise<{ error: string | null }> {
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));

  const oauthError =
    query.get('error_description') ||
    query.get('error') ||
    hash.get('error_description') ||
    hash.get('error');

  if (oauthError) {
    return { error: decodeURIComponent(oauthError.replace(/\+/g, ' ')) };
  }

  const hasCode = query.has('code');

  // Wait for detectSessionInUrl (runs on client init) to finish PKCE exchange
  for (let attempt = 0; attempt < 20; attempt++) {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) {
      return { error: error.message };
    }
    if (session) {
      return { error: null };
    }
    if (!hasCode && !hash.has('access_token')) {
      break;
    }
    await new Promise((r) => setTimeout(r, 150));
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    return { error: null };
  }

  if (hasCode) {
    return {
      error:
        'PKCE session could not be established. Stay on the same browser tab/port used to start Google sign-in, then try again. ' +
        `Ensure "${getAuthRedirectUrl()}" is in Supabase Redirect URLs.`,
    };
  }

  return {
    error: `Authentication incomplete. Add "${getAuthRedirectUrl()}" to Supabase → Authentication → URL Configuration → Redirect URLs.`,
  };
}

function formatEmailAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password. If you have not registered yet, use Sign Up first.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email before signing in. Check your inbox for the confirmation link.';
  }
  if (lower.includes('user not found')) {
    return 'No account found for this email. Please sign up first.';
  }
  return message;
}

function formatOAuthError(message: string): string {
  const redirect = getAuthRedirectUrl();
  const lower = message.toLowerCase();
  if (lower.includes('provider is not enabled')) {
    return 'Google provider is not enabled in Supabase. Enable it under Authentication → Providers → Google.';
  }
  if (lower.includes('pkce') || lower.includes('code verifier')) {
    return `PKCE error: complete sign-in in the same browser tab. Add "${redirect}" to Supabase Redirect URLs. Google Console redirect must be: ${getSupabaseAuthCallbackUrl()}`;
  }
  if (lower.includes('redirect')) {
    return `Redirect URL mismatch. Add "${redirect}" in Supabase → Authentication → URL Configuration → Redirect URLs.`;
  }
  return message;
}

export { supabase, validateSupabaseConnection, getSupabaseAuthCallbackUrl };
