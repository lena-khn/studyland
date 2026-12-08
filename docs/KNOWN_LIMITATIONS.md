# Known limitations & remaining work

## Not verified yet

- **Supabase backend not run live.** Migrations, RLS policies, SECURITY DEFINER functions, realtime room authorization, invite flows, planner sync and guest import are written and reviewed but have **not** been executed against a real project (no credentials were provided). Apply the migrations to a test project, then run authorization tests: try reading another user's rows, calling functions as another user, and joining another room's channel. Do this before launch.
- **Playwright e2e** spec exists (`e2e/smoke.spec.ts`) but wasn't run, because browser binaries weren't installed here.

- **Live town and community presence not run against Supabase.** Presence, broadcasts, the `town:` / `community:` RLS policies and `list_town_homes` were reviewed and unit-tested (validation, path finding) but not exercised with real accounts. Test with two browsers signed into different accounts in the same age group.
- **Town frame rate not measured.** The development browser pane throttles animation frames, so smoothness with many walkers still needs checking in a normal browser.

- **Immersive study rooms not yet run against Supabase.** Seats, pause/resume and open rooms (`0018`) and the 18-seat café with shared lighting (`0019`) pass the PGlite tests in `supabase/tests/seats.test.ts`, and the café scene was checked in the browser with the dev art page. The two-browser test (same room, same chairs, same countdown) still needs a Supabase project.

## Study room caveats

- **Reactions and activities are client-claimed.** Like the town, Realtime broadcast/presence sender ids aren't authenticated. A client can only show a reaction or activity for someone currently present, and the effect is cosmetic. Seats and the timer are server-side and can't be spoofed.
- **Only the café has the full immersive scene** (walking, seat choice, desk props). The other environments use the diorama scenes and seat people in chair order.
- **Café tables and chairs are procedural SVG.** Free-standing decor is rendered from the Kenney Furniture Kit (CC0); tables, wooden chairs and stools stay SVG because sitters are layered between a chair's seat and its backrest. The sofa and armchairs are sprites, so people sitting on them are drawn on top of the cushion rather than sunk into it.
- **Room lighting is per room, not per person.** Only the host of a private room can pin day, golden hour, night or rain; open rooms stay on `auto`, which follows each visitor's local clock.

## Live town caveats

- **Broadcast sender ids aren't authenticated by Supabase.** A malicious client can send a fake walk or emote for another person in the same neighbourhood. The client only accepts events for people currently present, and the effect is cosmetic, but a server-relayed channel would be needed to prevent it entirely.
- **Players draw above the scenery layer.** Someone walking directly behind a building can appear in front of it for a moment. Full per-frame depth sorting was avoided for performance.
- **Art refresh (houses, buildings, avatars, assets) is not part of this pass.** The town reuses the existing procedural SVG art.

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
