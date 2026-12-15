# Known limitations & remaining work

## Launch pass, 14 Dec 2026

- **Migrations 0028–0030, the billing functions and the website went live on 15 Dec 2026.** Checked live as a guest only; no signed-in account, free week or checkout has been tried there. Undo steps: `docs/MIGRATIONS.md`. Status of everything: `docs/release/RELEASE_REPORT.md`.
- **Shared homes** (`sharedHomes` flag) refresh every six seconds rather than live, have one fixed floor plan, and have not been used by two real accounts at once on Supabase.
- **Friendship minutes and companion names** are stored by the app in the profile. They are cosmetic, so the server doesn't verify them.
- **Analytics** stay off until the privacy policy mentions them (`analytics_enabled`, `VITE_ANALYTICS`).

## Not verified yet

- **Live study café not tested with two real accounts (Dec 2026).** The café branch was merged back in and its server logic (seats, pause/resume, rewards) passes the PGlite database tests, but invitations, presence, seating, timer sync and reconnection haven't been exercised end to end against the live Supabase project. Test with two accounts that are friends and in the same age group, e.g. one on `localhost:5173` and one on `localhost:5174` (separate origins keep separate sign-ins).
- **Migration `0019_cafe_seats_lighting.sql` is not applied on the live project.** Until it is, café chairs 12–17 fail with "unknown seat" and the host lighting control errors out.

- **Supabase backend not run live.** Migrations, RLS policies, SECURITY DEFINER functions, realtime room authorization, invite flows, planner sync and guest import are written and reviewed but have **not** been executed against a real project (no credentials were provided). Apply the migrations to a test project, then run authorization tests: try reading another user's rows, calling functions as another user, and joining another room's channel. Do this before launch.
- **Playwright e2e** spec exists (`e2e/smoke.spec.ts`) but wasn't run, because browser binaries weren't installed here.

- **Live town and community presence not run against Supabase.** Presence, broadcasts, the `town:` / `community:` RLS policies and `list_town_homes` were reviewed and unit-tested (validation, path finding) but not exercised with real accounts. Test with two browsers signed into different accounts in the same age group.
- **Town frame rate not measured.** The development browser pane throttles animation frames, so smoothness with many walkers still needs checking in a normal browser.

- **Immersive study rooms not yet run against Supabase.** Seats, pause/resume and open rooms (`0018`) and the 18-seat café with shared lighting (`0019`) pass the PGlite tests in `supabase/tests/seats.test.ts`, and the café scene was checked in the browser with the dev art page. The two-browser test (same room, same chairs, same countdown) still needs a Supabase project.

- **Migration `0026_feature_access.sql` (limits and free tries) went live on 2026-12-14** with 0024 and 0025 (0022 is still deliberately unapplied). It is tested in PGlite, which runs one query at a time, so the per-user lock hasn't been exercised under real parallel load.
- **No Paddle payment is on record as tested end to end, in sandbox or production.** Signature check, mapping, unlock and lock-again are covered by tests; the deployed Edge Functions talking to Paddle are not. Run the sandbox plan in `docs/BILLING.md`. `billing-reconcile` isn't scheduled yet, so a missed renewal webhook would lock out a paying member.

- **Migration `0027_age_heals_rooms.sql`** moves a host's own empty rooms to their age group when they first give it. Accounts without an age group are treated as teens by the server; the app now asks them (`AgeGate`).

## Launch scope (Phase 1, Dec 2026)

- **Hidden behind launch flags** in `src/game/features.ts`: Town, discussions, clubs, direct messages, gifting and the houses & gardens gallery. Their code, routes (now redirects) and database tables are untouched. Turn one on by flipping its flag, or all of them with `VITE_ALL_FEATURES=1`.
- **Migration `0024_counted_sessions.sql`** (live since 2026-12-14). It makes the server agree with the client that focus sessions under 10 minutes don't count toward session achievements, balanced days or balanced weeks.

- **Migration `0025_hours_unlocks.sql`** (live since 2026-12-14). It replaces XP with counted study minutes: `coin_wallets.xp` (and `coin_transactions.xp`) now hold minutes, `level_from_xp()` maps them to an unlock step via `unlock_hours()`, profiles return `study_hours` instead of `level`, and the `dream-home` achievement is removed. Apply 0024 and 0025 together with the matching app build. Renaming the `xp` columns is a later cleanup.
- **The Terms/legal pages still mention "XP"** (`src/pages/public/LegalPage.tsx`). Legal wording is only changed with the operator's approval, so it was left as is.
- **Gifting still requires "level 2"** on the server (`gift_min_level`), which now means 2 hours studied. Gifting is hidden at launch; reword its error if it is switched back on.

## Study room caveats

- **Reactions and activities are client-claimed.** Like the town, Realtime broadcast/presence sender ids aren't authenticated. A client can only show a reaction or activity for someone currently present, and the effect is cosmetic. Seats and the timer are server-side and can't be spoofed.
- **Only the café has the full immersive scene** (walking, seat choice, desk props). The other environments use the diorama scenes and seat people in chair order.
- **Café tables and chairs are procedural SVG.** Free-standing decor is rendered from the Kenney Furniture Kit (CC0); tables, wooden chairs and stools stay SVG because sitters are layered between a chair's seat and its backrest. The sofa and armchairs are sprites, so people sitting on them are drawn on top of the cushion rather than sunk into it.
- **Room lighting is per room, not per person.** Only the host of a private room can pin day, golden hour, night or rain; open rooms stay on `auto`, which follows each visitor's local clock.

## Live town caveats

- **Broadcast sender ids aren't authenticated by Supabase.** A malicious client can send a fake walk or emote for another person in the same neighbourhood. The client only accepts events for people currently present, and the effect is cosmetic, but a server-relayed channel would be needed to prevent it entirely.
- **Players draw above the scenery layer.** Someone walking directly behind a building can appear in front of it for a moment. Full per-frame depth sorting was avoided for performance.
- **Art refresh (houses, buildings, avatars, assets) is not part of this pass.** The town reuses the existing procedural SVG art.

## My Land world

- **No third-party 3D models or textures.** The brief allowed free asset sites and Blender. Neither was used: downloads need explicit approval per file, and Blender is not installed here. The whole world is original procedural SVG and GLSL instead (see `docs/ASSET_LICENSES.md`).
- **Weather is per visit.** A chosen sky or season on My Land is not saved and does not follow real weather. Seasons change the light and the air, not the plants on your lot.
- **Frame rate not measured on real devices.** The in-app preview throttles animation frames, so it could not be profiled there. The design keeps the cost low: one shader at 0.6× resolution capped at ~30 fps, parallax planes on their own GPU layers, and the pointer field sleeping when idle. "Lightweight worlds" in Settings, or Reduce motion, turns all of it off.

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
- **Monetization** is StudyLand Plus via Paddle (see `docs/BILLING.md`). Free keeps all studying, a starter home and limited free tries; Plus opens the rest, enforced by `has_plus()` and `feature_limits` in the database. Buying is one tap from any Plus lock or the pricing page: signed-out visitors create an account and the checkout opens by itself afterwards (`/app/plus?checkout=…`, `src/lib/returnTo.ts`).
- **Legal pages** are templates that the site operator must review and complete.
