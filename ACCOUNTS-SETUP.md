# Turn on buyer accounts (free Supabase, about 5 minutes)

Buyer accounts are already built into the site: a **Sign in / Sign up** button in the header, a heart on every beat (cards and beat pages), and an **/account/** page with the signed-in email, saved beats, and Sign out. They stay **hidden** until you fill in `assets/js/auth-config.js`. Browsing, unlimited leases, and Stripe buy links never need an account.

## Steps (Shammy)

1. Go to https://supabase.com, **Start your project**, sign in with GitHub (free plan, no card).
2. **New project** → name `shammybeats`, pick a region near you, set a database password (save it somewhere safe; the site doesn't use it). Wait about a minute.
3. **SQL Editor** → **New query** → paste everything from `supabase/setup.sql` → **Run**. This creates the saved-beats table with Row Level Security (people can only see their own).
4. **Authentication → URL Configuration**:
   - **Site URL**: `https://prodshammy.github.io/shammybeats/`
   - **Redirect URLs**: add `https://prodshammy.github.io/shammybeats/**`
5. **Project Settings → API**: copy the **Project URL** and the **anon / publishable** key.
6. Give those two values to Captain Cal (they are public browser keys, safe to share, but never share the `service_role` / secret key). They go in `assets/js/auth-config.js`:
   ```js
   url: "https://<project>.supabase.co",
   anonKey: "<anon key>",
   ```
   Commit and push to `main`. The deploy turns the buttons on within 1–2 minutes.

## Optional: Google sign-in

1. Google Cloud Console → **APIs & Services → Credentials → Create OAuth client ID** (Web application).
   Authorized redirect URI: `https://<project>.supabase.co/auth/v1/callback`
2. Supabase → **Authentication → Providers → Google** → paste the Client ID and Client Secret → enable.
3. Set `googleEnabled: true` in `assets/js/auth-config.js` and push.

## Notes

- Email confirmation is on by default (new buyers get a confirmation email). Supabase's built-in mailer is rate limited (a few emails per hour), fine for a small store; add a free SMTP provider later if the store gets busy.
- Free plan projects pause after 7 days with no activity. Unpause from the Supabase dashboard if that happens.
- Test: open the live site, tap **Sign in / Sign up**, create an account, tap a heart, open **My account**.
