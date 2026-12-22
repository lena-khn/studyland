# StudyLand

**Build your little world, one study session at a time.**

StudyLand is a cozy, gamified productivity web app. Every new player gets an **empty isometric plot of grass**. Focus sessions, finished tasks and balanced habits earn **Study Points**, which you spend on floors, walls, doors, windows, stairs, roofs, furniture and gardens to build a dream dollhouse from nothing, in any shape and layout. A separate **XP** system is permanent and unlocks new items as you level up.

It runs **fully offline in guest mode** with no credentials. Add a free Supabase project to turn on accounts, cloud saves, server-validated economy, friends, realtime study rooms, a moderated community and the opt-in Town Showcase.

**Live app:** https://studyland-beige.vercel.app

![StudyLand landing page](docs/audit/screens-v2/01-landing-hero.jpg)

| My Land | Focus timer |
| --- | --- |
| ![An isometric plot of land](docs/audit/screens-v2/03-my-land-first-view.jpg) | ![A 25-minute focus session at night](docs/audit/screens-v2/04-focus-subject-chip.jpg) |
| **The Little Shop** | **Planner** |
| ![Furniture shop](docs/audit/screens-v2/11-shop-hour-locks.jpg) | ![Planner](docs/audit/screens-v2/08-planner.jpg) |

---

## Quick start (local, no cloud)

```bash
npm install
npm run dev          # http://localhost:5173
```

You can start from the landing page, or go straight to `/onboarding`. Progress is stored in IndexedDB on your device.

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check (`tsc -b`) and production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Vitest unit tests (economy, timer, construction rules, catalog↔seed sync, content filter) |
| `npm run e2e` | Playwright smoke test (run `npx playwright install chromium` once first) |
| `npm run gen:seed` | Regenerate `supabase/migrations/0004_seed.sql` from the TypeScript catalog |

## Enabling StudyLand Cloud (optional, free tier)

1. Create a project at [supabase.com](https://supabase.com) (free tier).
2. Apply every file in `supabase/migrations/` **in order**, from `0001_schema.sql` to `0018_room_seats_pause.sql`. You can use `supabase db push` with the Supabase CLI, or paste each file into the SQL editor.
3. In **Authentication → URL configuration**, add `http://localhost:5173/auth/callback`, `http://localhost:5173/reset` and your production equivalents as redirect URLs.
4. In **Realtime settings**, make sure private channels / Realtime Authorization is enabled. Study rooms use private `room:<id>` channels guarded by RLS on `realtime.messages`.
5. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. **Never** put the `service_role` key in the frontend.
6. To make someone a moderator, run `update profiles set role = 'moderator' where id = '<user uuid>';` in the SQL editor.

Once configured, a guest who signs up is offered a **one-time, capped import** of their local progress. The server caps imported points, XP and item value, and validates every item id, so rewards are never duplicated.

## Architecture

```
src/
  app/            App shell, routing, hydration gate, error boundary
  assets/         Original SVG art: draw primitives, furniture, structure pieces, characters, registry
  engine/         Isometric math, catalog, pure construction rules (layout.ts), HouseScene renderer
  game/           Economy rules, XP curve, timer math, achievements, fictional town data
  features/       Feature UIs: house stage & sharing, focus timer, tasks, sound mixer, social
  pages/          Route pages (public, auth, app)
  services/       Supabase client, cloud economy RPCs, planner sync, social APIs
  stores/         Zustand stores persisted to IndexedDB (game, timer, plan, settings, sound, auth)
  lib/            Utilities, IndexedDB storage, Web Audio engine, PNG export, share links, sanitizer
supabase/migrations/   Schema, RLS, secure functions, generated seed
public/                PWA manifest, service worker, icons, hosting headers/redirects
```

**Rendering choice.** The brief suggested React Konva or PixiJS. I built a small custom **SVG isometric engine** (`src/engine`) instead. SVG gives crisp vector art at any zoom, accessible DOM nodes, painter's-order depth sorting, and PNG export with no canvas dependency. Each wall, floor tile, roof tile, opening and object is an independent drawable. Swapping in hand-painted PNG/SVG art later only needs an entry in `IMAGE_OVERRIDES` (`src/assets/registry.tsx`).

### Construction model

- A house is a `HouseLayout`: `floors["L:x,y"]`, `walls["L:h|v:x,y"]` (edges between tiles, optionally holding a door or window), `roofs["L:x,y"]`, and `objects[]` (furniture and wall décor with instance id, item id, position, level, rotation and color variant).
- Rules live in `src/engine/layout.ts` and are unit-tested: land bounds, storey permits, upper-floor support with one-tile balcony overhangs, walls needing an adjacent floor (fences excepted), openings and décor only on solid walls, no overlapping furniture, nothing straddling walls, stairs needing open space above, and roofs only on the top storey.
- **Ownership is derived, never double-charged:** `available = owned − placed`. Placing a piece uses one you own, or buys it after showing the cost. Removing it or undoing returns it to your inventory. Moving it is free.
- Server-side, `save_house()` re-validates every saved layout against the inventory, land size and permits.

### Economy (configurable)

Values are in `src/game/config.ts`, mirrored in the `economy_config` table.

| Activity | Study Points | Notes |
| --- | --- | --- |
| Welcome gift | 60 | once |
| Focus session ≥ 20 min | 25 | 10–19 min earns 10; longer sessions earn no more |
| Task completed | 5 | once per task; daily cap 50 |
| Break taken (≥ 3 min) | 2 | daily cap 10 |
| Daily goal reached | 15 | once per day |
| Balanced week (4 focus days + breaks) | 50 | once per week |
| Studied together | 10 | once per synced session |
| Achievements | 5–50 | once each, verified server-side |

The daily cap on focus points is 200, so there's no incentive to over-study. XP is capped at 60 minutes per session. Every reward is **idempotent** via a unique key (`focus:<id>`, `task:<id>` and so on), locally and in `coin_transactions (user_id, idempotency_key)`. Signed-in focus rewards can't credit more minutes than actually elapsed on the **server clock** since `start_focus_session`.

### Timer

Timers store timestamps, not ticks (`src/game/timer.ts`). They stay accurate in throttled background tabs, survive refreshes (persisted in IndexedDB) and complete exactly once.

## Study rooms

A study room is one shared, illustrated place (`/app/study/:id`). The café (`cafe`, and its rainy twin `rainy-cafe`) is the full immersive room; other environments use the simpler diorama scenes.

- **Seats** (`0018`): `claim_seat()` reserves a chair in `room_seats`, whose primary key makes double-booking impossible. Chairs are freed when someone leaves, is removed, or stops sending heartbeats for 90 s. Public spaces seat teens and adults separately, matching their separate Realtime topics. The café's 12 chairs are described in `src/features/studyroom/cafe/layout.ts` (their order is the server's seat numbers).
- **Shared timer**: the session stores start, focus/break lengths, rounds, `paused_at` and `paused_sec`. Every client derives the phase from those server timestamps (`roomPhase` in `src/features/community/rules.ts`, mirrored by `public.room_phase`), so late joiners and reconnecting users get the right time at once. Only the host starts, pauses, resumes or ends it.
- **Realtime** (`src/features/studyroom/useStudyRoom.ts`): presence on the private `room:<id>` channel carries who is here, their chair and their study activity; broadcasts carry reactions and "reload" pings. Walks are animated locally by every client from the seat change (`motion.ts`, A* over `CAFE_GRID`), so no movement is streamed.
- **Points**: unchanged. Heartbeats every 30 s; the server credits only continuous presence during unpaused focus and grants the together bonus once per session.
- **Room settings**: name, subject, place, focus/break, capacity (up to the place's chairs), ambience suggestion and access (`invite`, `friends`, `public`). Open rooms stay inside the host's age group and keep chat filtering, reports and blocking.
- **Art check**: in development, `/dev/study-scene` shows the café in every mood with sample avatars. It is not routed in production builds and never appears in a real room.

## Live town

- **Neighbourhoods** (`0007`, `0008`): the community is split into neighbourhoods of 12 homes. Joining prefers one where friends live; teens and adults never share one; under-13s get a solo town. Homes show only as their owners' house-visibility setting allows. Private homes appear as an anonymous cottage, and blocked users never appear.
- **Realtime** (`src/features/town/multiplayer.ts`): one private `town:<id>` channel per neighbourhood. Presence holds who is here: only people with *Show online status* on ever appear, capped at 24 walkers per neighbourhood. Broadcast carries a walk path (sent once per click and animated locally by every client), emotes, and "my house changed" pings. No movement is written to the database. Incoming payloads are validated (`multiplayer.test.ts`).
- **Walking** (`pathing.ts`): A* over a walkability grid built from the town layout, with string-pulling. `pathing.test.ts` checks that every home can reach every public building.
- **Day & night**: the whole world (Town, My Land, Build and the backdrop behind app pages) runs on one shared virtual clock (`src/world/daynight.ts`); only the Focus room follows local time. `lighting.tsx` draws the light sources: lamp pools, window glow, the lighthouse beam, moonlight, fireflies, morning mist and birds.
- NPC townsfolk never have name tags, while real players always do.

## Security & privacy summary

- RLS is enabled on **every** table. Private data is readable only by its owner.
- Profiles expose only `id, username, display_name, avatar, companion`, and only to friends, room-mates or people who chose public participation.
- All balance, ownership, reward, friend, room, invite, post and moderation mutations go through `SECURITY DEFINER` functions with a pinned `search_path`. Internal helpers are not executable by clients.
- Invite links use a 192-bit random token. Only its SHA-256 hash is stored. Links have expiry, max uses and revocation.
- The community has no DMs and no links. The client and Postgres both filter contact details and blocked words. It is rate-limited (5 posts per 10 minutes, 60 per day, no duplicates), has report → human moderation queue → hide/warn/suspend, and blocking applies everywhere.
- Ages: under-13s get every personal feature but no social features. Friend discovery and requests stay within the same age group (teen ↔ teen, adult ↔ adult).
- Everything is private by default. Exports contain no tasks or statistics. Share links carry the layout inside the URL fragment and are never uploaded.
- Data export (JSON) and permanent account deletion are in Settings.

## Deployment (Cloudflare Pages)

- Build command: `npm run build`. Output directory: `dist`.
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_URL`.
- `public/_redirects` provides SPA fallback, and `public/_headers` sets security and caching headers.
- Netlify reads the same files. Vercel needs an equivalent rewrite.

## Free-tier limits & graceful fallbacks

- **Supabase free tier** has limits on database size, auth emails per hour, realtime concurrent connections and messages, and pauses idle projects. If the cloud is unreachable, the app keeps working locally and shows an offline banner. Social pages explain what needs a connection.
- **Auth emails** on the built-in SMTP are heavily rate-limited. Configure your own SMTP before launch.
- **Hosting**: static assets only, so no server costs. Nothing here scales "free forever". Monitor usage.

## Testing status

- `npm test`: **30 unit tests passing** (economy idempotency and caps, timer pause/resume and background accuracy, 13 construction-rule tests, catalog↔seed sync, content filter).
- `npm run build`: type-check and production build pass.
- Manually checked in a browser: onboarding, dashboard, Build mode validation, the house interior/exterior with roofs, the town map and the landing page.
- **Not yet executed:** the Playwright e2e spec (needs `npx playwright install chromium`), and the SQL migrations, RLS policies and realtime rooms against a live Supabase project, because no credentials were available. **Run the migrations and test authorization before treating the cloud features as production-ready.**

See [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) for remaining work and [docs/ASSET_LICENSES.md](docs/ASSET_LICENSES.md) for asset provenance.
