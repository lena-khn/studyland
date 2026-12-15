# StudyLand: launch pass, 14 December 2026

**Live since 15 December 2026** on studyland-beige.vercel.app, at the new prices ($3.99 / $29.99). Shared homes and
analytics are off there. No user data was changed, and nothing is committed to git. Before-and-after screenshots: [`before/`](before/) (three public pages; earlier app screens are in [`../audit/screens-v2`](../audit/screens-v2/)) and [`after/`](after/) (25 pages at three sizes).

## 1. Problems found

**Would have cost money or data**
- Changing the Plus price would have locked out existing subscribers at their next renewal: plans were looked up by their *current* Paddle price id only.
- On a shared computer, the next person to sign in got the last person's planner copied into their account.
- Houses could save before their pieces were paid for. On a slow connection the server refused the layout and the build was lost without a message.
- With several purchases at once, replies arrived out of order and the points on screen stayed wrong.
- Plus coats looked identical on the panda and the penguin: people would have bought something invisible.

**Got in people's way**
- The landing page took 6.9 s to become usable on a desktop and about 18 s on a slow phone.
- On phones, Build's first-room card collapsed to one word per line and hid the land.
- A 50-minute session earned the same as a 20-minute one. Switching companion erased the name you gave it. The first-room guide nagged people who had already built a bigger house. "You did it!" came back on every reload. Links were lost while an account loaded. The "Next" tip slid under the status bar on phones.
- The landing promised gifts and a shared garden, which are switched off. Night turned the lawn brown.

## 2. What was done

| Area | State | Notes |
|---|---|---|
| Launch pricing, one source, price history | **Done, live** | |
| Free/Plus limits from your tables | **Mostly done** | See §3 |
| 7-day Plus, no card | **Done** | Once per account, after a first real session, can't charge |
| Upgrade screens per feature, with a free way on | **Done** | Shorter the second time |
| Pricing page | **Done** | |
| Landing: new hero, playable sample, growth, companions, FAQ, finale | **Done** | The sample session replaces the old landing timer |
| Onboarding: rhythm, look, warm-up minute, first decoration | **Done** | |
| Companions: three out at once, personalities, names that stick, friendship photos, habits | **Done** | |
| House styles: 11 one-tap looks with gardens | **Done** | Built from existing pieces. The floating cloud house needs new art and isn't included |
| Exams: countdown, revision planner that re-plans around what's done | **Done** | |
| Saved timers, saved sound mixes | **Done** | |
| Shared homes | **Working, behind a flag** | Four bedrooms, living room, garden, weekly goal, diary |
| Product analytics and an admin Insights page | **Done, switched off** | Needs a line in the privacy policy |
| Points: one per minute, up to 50; +20 for the first session | **Done** | Nobody earns less than before; daily cap unchanged |
| Regional prices, one-off purchases | **Prepared only** | Figures in one file; nothing on sale |
| Town and community, live study rooms, new study places, season events | **Not changed** | Town stays switched off, as you decided on 13 December |
| Privacy, terms and refund wording | **Not changed** | Your approval needed. The terms still mention "XP" |

## 3. Where Free and Plus differ from your tables

The full comparison is on `/pricing` and in `src/game/plans.ts`. Not matching your brief:

- **Not built, so not advertised:** recurring sessions, persistent private rooms, shared study goals in rooms, premium lighting tries, limited emotes, profile themes, report export as a Plus feature (data export is free for everyone).
- **More generous than asked:** Free has 12 study places, not 2. They were already free, and taking them away would hurt current users.
- Saved timers, exam countdowns, sounds and the 7-day charts are limited by the app, not the server. Someone determined could get round those on their own device.

## 4. Tests

- **Automated:** all 355 unit, database and billing-function tests pass, most of the new ones against the real migrations in a real Postgres engine. Covered: renewals at an old price, the free week starting once and ending, payment taking over from it, refunds and cancellation (existing), everything kept afterwards, every shared-home permission, two people placing on one spot, and no tracking of under-13s.
- **Billing functions:** the real checkout, manage, webhook and reconcile code runs against the real migrations with a stand-in for Paddle's API: buying, forged and repeated webhooks, Paddle being down, failed renewals, switching, refunds, coming back, missed webhooks and the live-payments lock.
- **End to end, in Edge:** 2 of 2 pass (landing sample; guest set-up, first decoration, timer surviving a refresh).
- **By hand in a local copy:** Free and Plus accounts, a real session through to points and photo, the free week starting and ending, a style bought and saved, a shared home opened by one account and furnished by another.
- **Page sweep:** 25 pages at desktop, tablet and phone size: no page wider than the screen and no unnamed buttons or links. One failed request (400) on one of the three visits to the study rooms page; it didn’t come back in six more tries and is **unexplained**.

**Not tested**
- A checkout in Paddle itself, sandbox or live. Everything is ready for it except two sandbox keys ([how](../../tools/paddle-sandbox/README.md)).
- Anything that needs Supabase Realtime with two live accounts: presence, study rooms, instant updates. Shared homes refresh every six seconds instead.
- Real phones, Safari and Firefox. Phone results are from Edge at phone size.
- Screen readers. Names, focus and contrast were only checked in part.

## 5. Loading

Edge, production build, this computer. "Usable" is when the loading screen is gone.

| Page | Usable before | Usable now | Return visit | Largest paint now | Layout shift |
|---|---|---|---|---|---|
| Landing, desktop | 6.9 s | 0.7 s | 0.6 s | 2.8 s | 0 |
| Pricing, desktop | 3.4 s | 0.7 s | 0.5 s | 0.4 s | 0.005 |
| Onboarding, desktop | 0.7 s | 0.6 s | 0.5 s | 1.0 s | 0 |
| Landing, slow phone (simulated: 4× slower CPU, slow 4G) | 18.2 s | 7.7 s | 2.2 s | 9.4 s | 0 |
| Pricing, slow phone (simulated: 4× slower CPU, slow 4G) | 9.8 s | 4.5 s | 1.7 s | 4.2 s | 0.002 |
| Onboarding, slow phone (simulated: 4× slower CPU, slow 4G) | 6.3 s | 4.5 s | 1.6 s | 4.7 s | 0 |

"Before" was measured earlier the same day on this pass's first build, before the loading work. Single runs, so treat small differences as noise.

The targets for good Core Web Vitals are a largest paint under 2.5 s and layout shift under 0.1. Layout shift passes
everywhere. Largest paint passes on desktop except a first landing visit, whose opening animation runs on purpose. It
doesn't pass for first visits on the simulated slow phone. The next step there is the 664 KB main script.

## 6. Launch checklist

1. Run the Paddle **sandbox** test plan in [`BILLING.md`](../BILLING.md). Still the biggest unknown.
2. ~~Back up production and apply the migrations ([`MIGRATIONS.md`](../MIGRATIONS.md)).~~ Done.
3. ~~Deploy `billing-checkout`, `billing-manage` and the website.~~ Done.
4. ~~Create new Paddle prices and run `billing_set_price` for both.~~ Done.
5. Schedule `billing-reconcile`. Without it, one missed webhook can lock out a paying member.
6. Test study rooms and shared homes with two real accounts, then set `VITE_SHARED_HOMES=1`.
7. Approve wording: a privacy line on analytics, "XP" in the terms, and the free week in the subscription terms. Then switch analytics on.

## 7. Try it yourself

`npm run local-backend` in one terminal, `npm run dev:local` in another, then <http://localhost:5192/login> with
`free-tester@local.test` or `plus-tester@local.test` and any password. Details: [`tools/local-backend`](../../tools/local-backend/README.md).
