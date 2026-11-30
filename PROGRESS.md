# Card Tracker – progress notes

Owner is new to coding: explain each step in plain English, keep answers short,
and ask before doing anything big. Work in small steps and say what to check after each.

Live site: https://billysch22.github.io/Card-tracker/  (GitHub Pages, main branch)

## Done
1. **Database** – `setup.sql` (cards table, row level security, private `card-photos` bucket).
   Already run in Supabase.
2. **Sign-in** – email + password (switched from magic link because the iPhone home-screen
   app keeps its login separate from Safari). "Forgot password" sends a reset link.
   `config.js` holds the Supabase URL and publishable key (safe to be public).
3. **Collection list** – count, search box, status filter, one row per card.
4. **Add card form** – all fields, Grade only shows when Graded, optional front/back photos
   (shrunk to JPEG, uploaded to `card-photos/<user id>/...`). *Not yet tested by owner.*

5. **Card detail screen** – all fields (blank shows a dash), photos via 1-hour signed links,
   status change saves instantly, Edit reuses the add form (replace/remove photos, old files
   cleaned up), Delete asks to confirm and removes photos too. *Not yet tested by owner.*

6. **Home screen + README** – `manifest.webmanifest`, icons in `icons/`, iPhone meta tags,
   plain-English `README.md`. No service worker (keeps updates simple; can add offline later).

**Version one is complete.** Ideas for later versions: price lookups, eBay, alerts, AI
(owner said not in v1).

## Owner to-dos
- Turn off "Allow new users to sign up" in Supabase (Authentication > Sign In / Providers).
- `setup.sql` now includes a GRANT line; already run by hand in Supabase.
- Delete the password SQL query from the Supabase SQL Editor history.

## Rules for version one
No price lookups, eBay, alerts or AI. Never invent card data – blank stays blank.
Large text, high contrast, light and dark mode.
