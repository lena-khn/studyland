# Try StudyLand locally, with every plan

A stand-in for Supabase: the real migrations run in an in-process Postgres (PGlite) behind the few
routes the app uses. No real accounts, no payments; everything is forgotten when it stops.

Needs an `.env.localtest` next to `package.json` (it is ignored by git):

    VITE_SUPABASE_URL=http://localhost:54400
    VITE_SUPABASE_ANON_KEY=local
    VITE_SHARED_HOMES=1
    VITE_ANALYTICS=1

Then, in two terminals: `npm run local-backend` and `npm run dev:local`, and open <http://localhost:5192/login>.
Any password works for these accounts:

| Email | What it is |
|---|---|
| `free-tester@local.test` | Free, 2,000 points, friends with plus |
| `plus-tester@local.test` | Plus, friends with free and mate |
| `mate-tester@local.test` | Free, friends with plus |
| `admin-tester@local.test` | Admin: Insights and moderation |
| `kid-tester@local.test` | Under 13: no community, no Plus screens |

Not simulated: Supabase Realtime (live presence, instant updates on other devices), email, and Paddle.

`node tools/local-backend/check.mjs` opens a build on port 5193 in Edge, visits every page at three sizes and
writes screenshots, errors and load timings to `docs/release/after`.
