# How to add a beat (plain English)

You edit the site at **https://prodshammy.github.io/shammybeats/admin/**. The editor is **Sveltia CMS** and signs in with a GitHub personal access token (no Netlify, no OAuth server). You do **not** need to hand-edit HTML.

## Sign in to the editor (once per browser)

1. Sign in to GitHub as **prodshammy** and open **https://github.com/settings/personal-access-tokens/new** (fine-grained token).
2. Name it `shammybeats editor`, set an expiration (90 days is fine), **Repository access** → *Only select repositories* → **prodshammy/shammybeats**.
3. **Repository permissions** → **Contents: Read and write** (Metadata read-only gets added automatically). Click **Generate token** and copy it.
4. Open **/admin/** and click **Sign In Using Access Token** (ignore the *Sign In with GitHub* button, it isn't set up). Paste the token. The browser remembers it, so you only do this again when the token expires.
5. Treat the token like a password. Never paste it in chat, in a file in the repo, or in a screenshot.

When you hit **Save/Publish**, the editor commits straight to `main` on GitHub. GitHub Actions then runs `node build.mjs` and deploys to GitHub Pages (about **1–2 minutes**). The edited files are `beats.json` and `mixing.json`, the same files `build.mjs` already reads, so nothing else changes.

## Flip Sampled (price + Stripe link)

Gray / editors: the **Sampled** toggle fully drives pricing on the live site.

1. Open **https://prodshammy.github.io/shammybeats/admin/**
2. **Beats** → **Beat catalog** → pick the beat
3. Flip **Sampled** on or off
4. Confirm both **Stripe link $100** (`link100`) and **Stripe link $50** (`link50`) are filled
5. **Publish / Save** — GitHub Actions rebuilds in about **1–2 minutes**

After rebuild:

- **Sampled ON** → **$50**, note *Contains a sample. Artist must clear the sample.*, buy button uses **link50**
- **Sampled OFF** → **$100**, buy button uses **link100**

## Add a new beat

1. In Stripe, create **one product** for the beat with **two prices** ($100 and $50), then a **Payment Link** for each. Copy both `buy.stripe.com` URLs.
2. Open **/admin/** → **Beats** → **Beat catalog**.
3. Add a list item under **Beats**:
   - **Name** — e.g. `HALO`
   - **ID / slug** — lowercase URL id, e.g. `halo` (page becomes `/beats/halo/`)
   - **BPM**, **Key**, optional **Mood**
   - **Sampled** — on if it contains a sample ($50); off for $100
   - **Audio** — upload the MP3
   - **Cover** — upload cover art
   - **Stripe link $100** and **Stripe link $50** — paste both URLs
   - **YouTube URL** — optional
   - **Hidden** — leave off so it shows on the site
4. Hit **Publish / Save**. GitHub Actions rebuilds; wait a minute or two and refresh the live site.

## Mixing portfolio

Under **Mixing & Mastering**, edit pricing Stripe links if needed, and add portfolio rows (title, artist, before/after audio, cover) when you have real before/afters. Don’t invent fake tracks.

## If something looks wrong

- Empty Buy button → missing `link100` / `link50` (or legacy `stripePaymentLink`) for the current Sampled state.
- Beat missing from the store → check **Hidden**, or that **id** is filled in.
- Price wrong after flipping Sampled → wait for the GitHub Actions deploy (~1–2 min, watch the Actions tab); confirm both links are set.
- Local rebuild: from this folder run `node build.mjs` and open `dist/`.


## Audio hosting (separate repo)

Store MP3s are served from the free public repo **prodshammy/shammybeats-audio** via GitHub Pages (`AUDIO_BASE` in `build.mjs`; jsDelivr rejected the ~850MB audio repo over its 50MB package limit). The Pages deploy does **not** publish `assets/audio/*.mp3`.

### After you upload a new beat in /admin

1. Save/publish the beat in the editor as usual (audio still lands in `assets/audio/` on GitHub via the CMS).
2. Copy the new MP3 into **prodshammy/shammybeats-audio** as `audio/<beat-id>.mp3` (same id/slug as the beat) and push `main`.
3. GitHub Pages usually updates within a few minutes of the push to `shammybeats-audio` `main`.
4. Confirm the live beat page `<audio>` src points at the GitHub Pages URL and playback/seek work.

Keep local `assets/audio/` files in the main repo for backups and editor uploads; they are just not deployed.


## Buyer accounts (sign up / sign in / saved beats)

Optional feature, built but **hidden until it is switched on**. See **ACCOUNTS-SETUP.md** for the 5-minute free Supabase setup. Until `assets/js/auth-config.js` has real keys, the live site looks and works exactly as before.
