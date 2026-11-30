# Card Tracker

A simple web app for tracking my sports card collection, mostly football autos, many
graded and low-numbered. It works in the browser on iPhone, iPad and computer, and can be
added to the iPhone home screen like an app. Cards are stored in Supabase, so they sync
between devices. Only I can see my cards.

**Live app:** https://billysch22.github.io/Card-tracker/

---

## What each file does

| File | What it is |
|---|---|
| `index.html` | The page itself: every screen (sign in, list, add/edit, card detail). |
| `style.css` | How it looks: big text, high contrast, light and dark mode. |
| `app.js` | What it does: signing in, loading, saving, photos, deleting. |
| `config.js` | **The one file you fill in:** your Supabase URL and publishable key. |
| `setup.sql` | Creates the database table, security rules and photo storage. Run once in Supabase. |
| `manifest.webmanifest` + `icons/` | Lets the app go on the home screen with its own name and icon. |
| `PROGRESS.md` | Notes on what's done and what's next. |

---

## One-time Supabase setup

You only do this once (already done for the live app).

1. **Create a project** at supabase.com (free).
2. **Make the database:** SQL Editor → New query → paste everything in `setup.sql` → Run.
3. **Copy your keys:** Project Settings → API. Put the **Project URL** and the
   **publishable (anon) key** into `config.js`.
   - The publishable key is meant to be public. Your security rules protect your data.
   - **Never** put the `service_role` or `secret` key anywhere in this project.
4. **Tell Supabase your web address:** Authentication → URL Configuration.
   Set **Site URL** to your live address and add it under **Redirect URLs**.
   (Add `http://localhost:8000` too if you run it on your computer.)
5. **Create your account and set a password** (see "Signing in" below).
6. **Turn off new sign-ups** so nobody else can make an account:
   Authentication → Sign In / Providers → turn off "Allow new users to sign up".

---

## Signing in

You sign in with your **email and password**. Each device remembers you, so you only sign
in once per device (and once more inside the home-screen app).

**Forgot your password?** Type your email on the sign-in screen and tap
"Forgot password, or need to set one?". Supabase emails you a link that opens a screen to
choose a new one. The free email service only sends a few emails per hour, so double-check
the address before you tap.

---

## Add it to your iPhone or iPad home screen

1. Open the live app in **Safari**.
2. Tap the **Share** button (square with an arrow pointing up).
3. Scroll down and tap **Add to Home Screen**, then **Add**.
4. Open it from the new **Cards** icon and sign in once.

It opens full screen, without Safari's address bar, like a normal app.

---

## Run it on your computer (optional)

The app is just files, but browsers need them served by a small local web server.
Most Macs already have Python, which includes one.

1. Download the project: on GitHub, tap the green **Code** button → **Download ZIP**,
   then unzip it.
2. Open **Terminal**, type `cd ` (with a space), drag the unzipped folder into the
   Terminal window, and press Return.
3. Start the server:
   ```bash
   python3 -m http.server 8000
   ```
4. Open **http://localhost:8000** in your browser.
5. Press **Control + C** in Terminal to stop it.

Make sure `http://localhost:8000` is in Supabase's Redirect URLs (setup step 4).

---

## Put it online for free

### Option A: GitHub Pages (what the live app uses)
1. Put the files in a **public** GitHub repository.
2. Repository → **Settings** → **Pages** → Branch: **main**, folder **/ (root)** → **Save**.
3. After a minute or two it's live at `https://YOUR-USERNAME.github.io/REPO-NAME/`.
4. Add that address to Supabase (setup step 4).

### Option B: Netlify (works with private repositories too)
1. Sign up free at netlify.com.
2. Easiest way: **Add new site → Deploy manually**, then drag the project folder onto the page.
   Or connect your GitHub repository so it updates automatically.
3. Netlify gives you an address like `https://something.netlify.app`.
4. Add that address to Supabase (setup step 4).

### After you change the code
With GitHub Pages, once the changes are on GitHub, the live site updates in a minute or two.
If your phone still shows the old version, close the app completely and reopen it, or
pull down to refresh in Safari.

---

## What's in version one

- Sign in with email and password (only you can see your cards)
- Collection list with a card count, search box and status filter
- Add a card: player, year, set, card type, numbering, raw/graded, grade, what you paid,
  status, notes, and optional front and back photos
- Card page: see everything, change status, edit, add or replace photos, delete
  (with a confirmation first)
- Blank fields stay blank: the app never fills in card info for you

**Not in version one (planned for later):** price lookups, eBay connections, alerts, AI features.
