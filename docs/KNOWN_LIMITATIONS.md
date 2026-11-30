# Known limitations & remaining work

## Not verified yet

- **Supabase backend not run live.** Migrations, RLS policies, SECURITY DEFINER functions, realtime room authorization, invite flows, planner sync and guest import are written and reviewed but have **not** been executed against a real project (no credentials were provided). Apply the migrations to a test project, then run authorization tests: try reading another user's rows, calling functions as another user, and joining another room's channel. Do this before launch.
- **Playwright e2e** spec exists (`e2e/smoke.spec.ts`) but wasn't run, because browser binaries weren't installed here.

## Product gaps

- **Art fidelity.** All art is procedural SVG built from shared isometric primitives. It is consistent and original, but simpler than the hand-painted reference images. The registry supports dropping in illustrated PNG/SVG replacements per item.
- **Rotation** is a mirror (two orientations). True four-way furniture facing would need separate back-facing art.
- **Roof shapes**: gable (either ridge direction) and flat. Hips, dormers and L-shaped roof joins aren't modelled.
- **Planner sync** is last-writer-wins per device. There is no field-level merge for simultaneous edits on two devices.
- **Server-side task rewards** can't prove a task is real (tasks are user-authored). They're bounded by the daily cap of 50 points and one reward per task id.
- **Guest import** is trust-limited by design. It's capped at 1,500 points, 5,000 XP and 5,000 points of item value, and happens once.
- **Community moderation** needs real human moderators. Automated filters are only a first line of defence. Image uploads aren't supported, which avoids needing media moderation.
- **Notifications**: in-app plus browser notifications while the tab is in the background. There are no push notifications when the app is closed, since that needs a push service and server.
- **PWA icons**: an SVG icon is provided. Generate `public/icon-192.png` and `public/icon-512.png` from `public/icon.svg` for the widest install support.
- **Monetization** is intentionally absent. The schema has an `is_premium` flag reserved for future optional cosmetics. Nothing is sold, and no payment code exists.
- **Legal pages** are templates that the site operator must review and complete.
