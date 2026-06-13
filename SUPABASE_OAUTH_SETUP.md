Supabase Google OAuth Setup
==========================

This project uses Supabase for authentication and a client-side OAuth flow. For security, do NOT commit your Google Client Secret into source control. Instead, add the Client ID and Client Secret in the Supabase Dashboard.

Steps to configure Google provider (summary):

1. Create credentials in Google Cloud Console
   - Go to: APIs & Services → Credentials → Create Credentials → OAuth 2.0 Client ID
   - Application type: Web application
   - Authorized JavaScript origins: `http://localhost:5173`
   - Authorized redirect URIs: `http://localhost:5173/auth/callback`
   - After creation you'll get a **Client ID** and **Client secret**.

2. Configure Supabase
   - Open your Supabase project → Authentication → Settings → External OAuth Providers → Google
   - Paste the **Client ID** and **Client Secret** into the Google provider fields and save.

3. Local dev environment
   - Ensure your `.env` contains valid `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the project.
   - The frontend uses `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: '/auth/callback' } })`.

4. Redirect URI
   - Confirm the redirect URI `http://localhost:5173/auth/callback` is listed in both Google Cloud Console and (if required) in Supabase settings.

Notes
 - Client ID (example you provided): `793622181460-dvuc6ibtpccs4ims20t8maeadbnfb7qc.apps.googleusercontent.com`
 - Do NOT commit the Client Secret. Store it only in the Supabase Dashboard or in a secure secrets manager.
 - If you want server-side session cookies (HttpOnly), create a server endpoint that exchanges the OAuth token with Supabase using the service role key, then sets an HttpOnly cookie. This requires `SUPABASE_SERVICE_ROLE_KEY` and a small server (Edge function, serverless, or Express).

Troubleshooting
 - If redirect fails with `invalid_client` or `redirect_uri_mismatch`, re-check the redirect URI in Google Cloud Console.
 - If no tokens arrive at `/auth/callback`, inspect the URL for `error_description` in the query/hash.
