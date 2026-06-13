# Google OAuth Consent Screen Configuration Guide
## Transform Supabase Domain → ProposalAI Branding

---

## 📍 Problem You're Seeing Now

Currently, when users click "Continue with Google", they see:

```
nwqfhjrrnwbrcogaszsc.supabase.co wants access to your data...
```

This looks unprofessional and confusing because it shows the Supabase hosting domain instead of your app name.

---

## ✅ Solution: Configure OAuth Consent Screen

After following this guide, users will see:

```
ProposalAI wants access to your Google Account

Sign in with your Google Account to continue to ProposalAI
```

Much more professional! 🎯

---

## 🚀 Step-by-Step Instructions

### **STEP 1: Access Google Cloud Console**

1. Open your browser and go to: https://console.cloud.google.com/
2. **Make sure you're logged in** with the Google account that owns your OAuth credentials
3. In the **top-left corner**, click the dropdown (shows your project name)
4. Ensure you're in the correct Google Cloud Project (the one with your OAuth Client ID)
   - Project name should match where you created `793622181460-dvuc6ibtpccs4ims20t8maeadbnfb7qc.apps.googleusercontent.com`

✅ **Verification**: You should see your project name in the top-left corner

---

### **STEP 2: Navigate to OAuth Consent Screen**

1. In the **search bar** at the top of Google Cloud Console, search for: `oauth consent screen`
2. **Click on the search result** labeled **"OAuth Consent Screen"**
   - It's under "APIs & Services" → "OAuth Consent Screen"

✅ **Verification**: You should see a page with the title "OAuth Consent Screen" and options for "Internal" or "External"

---

### **STEP 3: Select User Type**

You should see two options:

```
📦 Internal
   (Only works with Google Workspace accounts)

📦 External  ← SELECT THIS ONE
   (Works with any Google account)
```

1. **Click on "External"**
2. Click the **"CREATE"** button that appears

✅ **Verification**: You should now see a form to edit the OAuth Consent Screen

---

### **STEP 4: Fill in App Information (CRITICAL SECTION)**

This is the section that determines what users see! Fill in these **exact fields**:

#### **App name** (MOST IMPORTANT)
```
Field Name: App name
Current Value: (probably blank or says "Supabase")
CHANGE TO: ProposalAI
```

**Why this matters**: This is what will appear at the top of the Google OAuth screen instead of "nwqfhjrrnwbrcogaszsc.supabase.co"

#### **App logo** (Optional but Recommended)
```
Field Name: App logo
Current Value: (blank)
CHANGE TO: Upload your ProposalAI logo (PNG/JPG, 120x120 pixels recommended)
```

**Steps to add logo:**
1. Click **"Upload image"** button
2. Select a PNG or JPG file (minimum 120x120 pixels)
3. Recommended: Create a simple square logo with your app colors

#### **Application home page** (Where users go after login)
```
Field Name: Application home page
Current Value: (blank)
CHANGE TO: https://yourappurl.com
(or http://localhost:5174 for local testing)
```

#### **Application privacy policy link** (Optional)
```
Field Name: Privacy policy link
Current Value: (blank)
CHANGE TO: https://yourcompany.com/privacy
(Leave blank if you don't have one yet)
```

#### **Application terms of service link** (Optional)
```
Field Name: Terms of service link
Current Value: (blank)
CHANGE TO: https://yourcompany.com/terms
(Leave blank if you don't have one yet)
```

✅ **Verification**: "ProposalAI" should now appear in the "App name" field

---

### **STEP 5: Add Developer Contact Information**

Scroll down to find **"Developer contact information"** section:

1. Add your email address (e.g., `bilal@yourcompany.com`)
2. You can add multiple emails separated by commas if needed

**Why**: Google will contact you if there are issues with your OAuth configuration

✅ **Verification**: Your email appears in the developer contact section

---

### **STEP 6: Click "SAVE AND CONTINUE"**

1. Scroll down to the bottom of the form
2. Click the blue **"SAVE AND CONTINUE"** button
3. **Wait for the page to load** (may take a few seconds)

✅ **Verification**: You should be moved to "Step 2 - Scopes"

---

### **STEP 7: Configure Scopes (What Permissions to Request)**

You're now on the **"Scopes"** page. This controls what user data you request.

1. Click the button: **"ADD OR REMOVE SCOPES"**

2. A modal window will appear with a list of available scopes

3. **Search for and select these scopes**:
   ```
   ☑ openid          (Verify user identity)
   ☑ email           (Access user's email address)
   ☑ profile         (Access user's name and picture)
   ```

4. **Steps to select scopes**:
   - In the search box, type `email`
   - Check the checkbox next to `https://www.googleapis.com/auth/userinfo.email`
   - Then type `profile`
   - Check the checkbox next to `https://www.googleapis.com/auth/userinfo.profile`
   - Then type `openid`
   - Check the checkbox next to `openid`

5. Click **"UPDATE"** button to confirm scope selection

6. Click **"SAVE AND CONTINUE"** to proceed

✅ **Verification**: You should see your selected scopes listed (email, profile, openid)

---

### **STEP 8: Configure Test Users (Optional)**

You're now on the **"Test users"** page.

**Option A: Development/Testing (Recommended)**
- Add your own email address(es) to test the login flow
- Click **"ADD USERS"**
- Enter your email: `your.email@gmail.com`
- Click "Add"

**Option B: Production (Skip this)**
- Leave this empty if you want all Google users to be able to sign in

Click **"SAVE AND CONTINUE"**

✅ **Verification**: Your test user email appears (if you added one)

---

### **STEP 9: Review and Confirm**

You're now on the **"Summary"** page. This shows all your configuration:

```
App name: ProposalAI ✓
App logo: [Your Logo] ✓
Developer email: bilal@company.com ✓
Scopes: email, profile, openid ✓
```

1. **Review all settings** - make sure "ProposalAI" appears as the app name
2. Click **"BACK TO DASHBOARD"** to finish

✅ **Verification**: You're back on the main OAuth Consent Screen dashboard

---

### **STEP 10: Verify Your OAuth Client ID**

Now verify that your OAuth Client ID is correctly linked:

1. In the left sidebar, click: **"Credentials"**
2. You should see your OAuth 2.0 Client ID listed:
   ```
   Client ID: 793622181460-dvuc6ibtpccs4ims20t8maeadbnfb7qc.apps.googleusercontent.com
   Client Type: Web application
   ```
3. Click on it to verify settings:
   - **Authorized JavaScript origins**: Should include `http://localhost:5174`
   - **Authorized redirect URIs**: Should include `http://localhost:5174/auth/callback`

✅ **Verification**: Your Client ID shows the correct redirect URIs

---

## 🧪 Testing the New Branding

### **Local Testing**

1. Go to your app at: http://localhost:5174
2. Click **"Continue with Google"**
3. **Expected behavior**:
   - ✅ Google sign-in page appears
   - ✅ Top of page shows: **"ProposalAI"** (not Supabase domain)
   - ✅ Your app logo appears (if you uploaded one)
   - ✅ Shows your saved Google account(s) for quick selection
   - ✅ Click your account → redirects to dashboard
   - ✅ User data (email, name) is retrieved

### **Troubleshooting Testing**

| Issue | Solution |
|-------|----------|
| Still see Supabase domain | **Clear browser cache** (Ctrl+Shift+Delete), wait 10 minutes, reload |
| Logo not showing | Ensure image is PNG/JPG, at least 120x120 pixels |
| No saved Google accounts | Make sure browser/system is logged into Google |
| Redirect error | Verify `http://localhost:5174/auth/callback` is in authorized redirect URIs |
| "Unsupported provider" error | Verify Google OAuth is enabled in Supabase Dashboard |

---

## 📋 Field-by-Field Quick Reference

### **What You Changed**

| Section | Field | Before | After |
|---------|-------|--------|-------|
| **App Info** | App name | (blank or Supabase) | **ProposalAI** |
| **App Info** | App logo | (none) | Your logo image |
| **App Info** | Home page | (blank) | `http://localhost:5174` |
| **Developer** | Contact email | (none) | your.email@gmail.com |
| **Scopes** | Permissions | (none) | email, profile, openid |

---

## 🔒 Security Checklist

Before going to production:

- [ ] App name: ProposalAI (professional name, not domain)
- [ ] App logo: Uploaded and visible in preview
- [ ] Scopes: Limited to `email`, `profile`, `openid` (not over-requesting)
- [ ] Privacy policy link: Set (required for production)
- [ ] Terms of service link: Set (required for production)
- [ ] Test users: Added your account for testing
- [ ] Redirect URIs: Correct in both Google Cloud Console AND Supabase
- [ ] PKCE flow: Enabled in supabase.ts ✓
- [ ] No Client Secret: Never committed to git ✓

---

## 🎨 Branding Best Practices

### **App Logo Recommendations**

- **Size**: 120x120 pixels (minimum)
- **Format**: PNG or JPG
- **Design**: Square, with padding
- **Colors**: Use your brand colors
- **Text**: Optional, but helpful for recognition

### **App Name Guidelines**

- **Good**: "ProposalAI", "Bid Engine", "TenderPro"
- **Bad**: "nwqfhjrrnwbrcogaszsc.supabase.co", "Web App", "App"
- **Keep it**: Short (1-3 words), memorable, professional

---

## 📞 Production Checklist

When you're ready to deploy to production:

1. **Update redirect URIs** to your production domain:
   ```
   https://yourdomain.com/auth/callback
   (not http://localhost:5174)
   ```

2. **Add privacy policy URL**:
   ```
   Update in Google Cloud Console → OAuth Consent Screen
   https://yourdomain.com/privacy
   ```

3. **Add terms of service URL**:
   ```
   Update in Google Cloud Console → OAuth Consent Screen
   https://yourdomain.com/terms
   ```

4. **Change user type from "Testing" to "Production"**:
   - Go to OAuth Consent Screen
   - Click "Change to Production" (if available)
   - This allows all Google users to sign in

5. **Verify all settings in Supabase**:
   - Go to Supabase Dashboard → Authentication → Providers → Google
   - Confirm Client ID and Client Secret are saved
   - Confirm "Enabled" toggle is ON

---

## ✨ Result After Completion

Users will now see a **professional ProposalAI branding** instead of the technical Supabase domain:

```
┌─────────────────────────────────────┐
│         [ProposalAI Logo]           │
│                                     │
│  Sign in with your Google Account   │
│  to continue to ProposalAI          │
│                                     │
│  ☐ your.email@gmail.com            │
│  ☐ another.email@gmail.com         │
│                                     │
│  ┌─────────────────────────────────┐│
│  │  Continue with saved account    ││
│  └─────────────────────────────────┘│
└─────────────────────────────────────┘
```

Instead of:

```
┌─────────────────────────────────────┐
│  nwqfhjrrnwbrcogaszsc.supabase.co   │
│  wants access to your data          │
│                                     │
│  ┌─────────────────────────────────┐│
│  │  Continue with Google           ││
│  └─────────────────────────────────┘│
└─────────────────────────────────────┘
```

---

## 🔗 Useful Links

- [Google Cloud Console](https://console.cloud.google.com/)
- [Google OAuth Consent Screen Docs](https://support.google.com/cloud/answer/10311614)
- [Supabase Google OAuth Setup](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [OAuth 2.0 Best Practices](https://oauth.net/2/)

---

## ❓ Common Questions

**Q: How long does it take for changes to appear?**
A: Usually 5-10 minutes. Try clearing browser cache and waiting.

**Q: Can I use a different app name than "ProposalAI"?**
A: Yes! Use any professional name for your app.

**Q: Do I need to update my Supabase settings?**
A: No, Supabase is already configured. This is just Google Cloud Console customization.

**Q: Will this break existing users' sessions?**
A: No, it's purely cosmetic branding. All OAuth logic remains the same.

**Q: What if I don't upload a logo?**
A: It's optional. The app name alone will make a big difference.

---

## 📞 Support

If you encounter issues after following these steps:

1. Check the **Troubleshooting Testing** section above
2. Verify all URLs exactly match (no typos, correct protocol: `http://` vs `https://`)
3. Clear browser cache completely
4. Try in an **incognito/private window** (to rule out cache issues)
5. Check browser console (F12) for error messages
6. Verify Google provider is enabled in Supabase Dashboard

---

**You're now ready for professional OAuth branding! 🎉**
