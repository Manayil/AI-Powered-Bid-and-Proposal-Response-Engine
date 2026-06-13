# Google OAuth Branding Setup Guide

## Problem
When users click "Continue with Google", they see the Supabase domain (`nwqfhjrrnwbrcogaszsc.supabase.co`) instead of your app name ("ProposalAI"). This happens because the OAuth Consent Screen is not configured in Google Cloud Console.

## Solution: Configure OAuth Consent Screen in Google Cloud Console

### Prerequisites
- You have a Google Cloud Project with the OAuth Client ID already created
- Client ID: `793622181460-dvuc6ibtpccs4ims20t8maeadbnfb7qc.apps.googleusercontent.com`

---

## Step-by-Step Setup

### 1. Go to Google Cloud Console
1. Open [Google Cloud Console](https://console.cloud.google.com/)
2. Make sure you're in the correct project (top-left dropdown)
3. Search for **"OAuth consent screen"** in the search bar
4. Click on **"OAuth consent screen"** result

### 2. Configure OAuth Consent Screen

#### **User Type Selection**
- Select **"External"** (unless you have a Google Workspace account)
- Click **"CREATE"**

#### **App Information (Step 1)**
Fill in the following fields:

| Field | Value |
|-------|-------|
| **App name** | `ProposalAI` ✓ (This is what users will see) |
| **User support email** | Your email address (e.g., bilal@example.com) |
| **App logo** | (Optional) Upload a logo for ProposalAI |

**Developer Contact Information:**
- Add your email address(es)

Click **"SAVE AND CONTINUE"**

#### **Scopes (Step 2)**
1. Click **"ADD OR REMOVE SCOPES"**
2. Search for and add these scopes:
   - `openid` - Verify user identity
   - `email` - Access user's email address
   - `profile` - Access user's profile information
   
3. Click **"UPDATE"**
4. Click **"SAVE AND CONTINUE"**

#### **Test Users (Step 3)**
- This is optional for development
- If you want to limit who can sign in during testing, add your email addresses here
- For production, skip this step
- Click **"SAVE AND CONTINUE"**

#### **Summary (Step 4)**
- Review all settings
- Click **"BACK TO DASHBOARD"**

---

## How This Fixes Your OAuth Flow

### Before Configuration
```
User clicks "Continue with Google"
    ↓
Sees: "nwqfhjrrnwbrcogaszsc.supabase.co wants access to..."
    ↓
Confusing (looks like a third-party service)
```

### After Configuration
```
User clicks "Continue with Google"
    ↓
Sees: "ProposalAI wants access to your email and profile..."
    ↓
Shows saved email accounts for quick selection
    ↓
One-click sign-in ✓
    ↓
Redirects back to dashboard
```

---

## OAuth Flow Improvements Made

Your app has been updated with **professional OAuth parameters**:

### `src/lib/auth.ts` - Updated Configuration

```typescript
// ✓ prompt: 'select_account' — Shows saved email accounts
// ✓ scopes: 'openid email profile' — Requests only necessary data
// ✓ access_type: 'online' — Uses shorter-lived tokens (more secure)
// ✓ include_granted_scopes: 'true' — Remembers previous permissions
```

**Benefits:**
- ✅ Users see their saved Google accounts
- ✅ One-click sign-in experience
- ✅ No unnecessary consent prompts every time
- ✅ Professional branding with "ProposalAI" name
- ✅ Better security with online tokens

---

## Verification Checklist

After configuring Google Cloud Console:

- [ ] OAuth Consent Screen has App name: **ProposalAI**
- [ ] Scopes include: `openid`, `email`, `profile`
- [ ] Developer contact email is set
- [ ] Redirect URI: `http://localhost:5174/auth/callback` is in Google OAuth Client configuration
- [ ] Redirect URI: `https://nwqfhjrrnwbrcogaszsc.supabase.co/auth/v1/callback` is in Supabase

### Test the Flow

1. Go to http://localhost:5174
2. Click **"Continue with Google"**
3. You should see:
   - **"ProposalAI"** at the top (not Supabase domain)
   - Your saved Google accounts (if you're logged into Chrome/browser)
   - Click your account for one-click sign-in
4. You should be redirected to the dashboard
5. Check that your email and profile loaded correctly

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Still see "nwqfhjrrnwbrcogaszsc.supabase.co" | Clear browser cache (Ctrl+Shift+Delete), wait 5-10 minutes for changes to propagate |
| No saved email accounts showing | Make sure you're logged into your Google account in the browser |
| Getting "Unsupported provider" error | Verify Google OAuth is enabled in Supabase → Authentication → Providers → Google |
| Redirect loop | Confirm redirect URIs match in both Google Cloud Console and Supabase |

---

## Security Notes

- ✅ **No Client Secret in frontend** — Supabase handles OAuth securely server-side
- ✅ **PKCE flow enabled** — Prevents authorization code interception
- ✅ **Online tokens** — Shorter expiration, auto-refresh with refresh token
- ✅ **Session persistence** — Handled by Supabase `persistSession: true`

---

## Reference Links

- [Google Cloud OAuth Consent Screen Docs](https://support.google.com/cloud/answer/10311614)
- [Supabase Google OAuth Setup](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [OAuth 2.0 PKCE Flow](https://tools.ietf.org/html/rfc7636)
