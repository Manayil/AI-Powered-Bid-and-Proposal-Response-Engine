import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { completeOAuthCallback, getAuthRedirectUrl, getSupabaseAuthCallbackUrl } from '../lib/auth';

export default function AuthCallback() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    const finish = () => {
      if (cancelled) return;
      window.history.replaceState({}, document.title, '/auth/callback');
      navigate('/dashboard', { replace: true });
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session) {
        finish();
      }
    });

    (async () => {
      const result = await completeOAuthCallback();
      if (cancelled) return;

      if (result.error) {
        setError(result.error);
        setLoading(false);
        return;
      }

      finish();
    })();

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [navigate]);

  if (loading && !error) {
    return (
      <div className="min-h-screen gradient-bg flex flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p>Completing Google sign-in…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center p-4">
        <div className="max-w-lg glass-card rounded-2xl p-8 text-center">
          <AlertCircle className="w-10 h-10 text-error mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-foreground mb-2">Sign-in failed</h2>
          <p className="text-sm text-muted-foreground mb-4">{error}</p>
          <div className="text-left text-xs text-muted-foreground space-y-3 bg-muted/20 p-4 rounded-lg">
            <p>
              <strong className="text-foreground">Supabase Redirect URL</strong> (add in Auth → URL Configuration):
              <br />
              <code className="text-primary break-all">{getAuthRedirectUrl()}</code>
            </p>
            <p>
              <strong className="text-foreground">Google Cloud redirect URI</strong> (OAuth client):
              <br />
              <code className="text-primary break-all">{getSupabaseAuthCallbackUrl()}</code>
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/login', { replace: true })}
            className="mt-6 text-sm text-primary hover:underline"
          >
            Back to login
          </button>
        </div>
      </div>
    );
  }

  return null;
}
