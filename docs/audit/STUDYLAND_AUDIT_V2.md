# StudyLand — Product Audit v2 (after Phase 1)

*14 Dec 2026 · audit only: nothing in the product, database or design was changed for this report.*
*v1 (13 Dec) is kept as [STUDYLAND_AUDIT.md](STUDYLAND_AUDIT.md). This version re-walks the current app after Phase 1, the 10-minute rule, the hours-studied change and the subjects work, and refreshes every recommendation.*

## How to read this

- **[O] Observed:** seen in the running app (local dev build, fresh guest, 1366×820 and 375×812 phone) or read in the code. Screenshots: [`screens-v2/`](screens-v2/) (v1 shots in [`screens/`](screens/)).
- **[A] Assumption:** product judgement. It has not been tested with users. No analytics or user feedback exist behind any of it.
- **[R] Researched:** checked on the web this session (sources at the end).
- **[K] Background knowledge:** not re-checked this session.

**What I could not test.** I didn't create an account, so I reviewed sign-up, live rooms, friends, checkout and Plus purchase through code only. The live Supabase backend has never run (KNOWN_LIMITATIONS). I couldn't wait out a real 25-minute session. Instead I back-dated a running session in the browser's saved data so it finished. That exercises the real completion code, but not a real 25 minutes of use.

---

## 0. Verdict now

Phase 1 worked. The app now says one thing more clearly: **focus → Study Points and hours → build your home → with a plush buddy beside you**. Navigation has 3 main places, onboarding is 4 short screens, the fake celebrations are gone, and one number (hours studied) replaces three (XP, level, house score). In the browser, the core loop runs end to end on a fresh guest without dead ends [O].

**What still holds it back** is mostly no longer feature count. It is the **first 10 minutes after onboarding**:
- You land on an empty lawn, and "go build it" opens a 12-category builder rather than a guided first room ([03](screens-v2/03-my-land-first-view.jpg), [06](screens-v2/06-build-after-go-build-it.jpg)).
- The art style changes between the landing page and the app.
- The new hours system is invisible on phones.

Next priority: **Phase 2: perfect the first hour**, not more features.

---

## 1. Status of v1's 10 biggest problems

| # | v1 problem | Status | Evidence |
|---|---|---|---|
| 1 | ~10 products; the core loop buried | **Mostly fixed** | Town, discussions, clubs, messages, gifting and showcases are behind switches ([features.ts](../../src/game/features.ts)) [O]. Planner (7 tabs) and Settings (89 controls) are still heavy [O]. |
| 2 | No guided first build | **Open** | "Go build it" opens Build on Foundations, with no outline or room template ([06](screens-v2/06-build-after-go-build-it.jpg)) [O]. |
| 3 | Rewards for 0-minute sessions; cheap badges | **Fixed** | Under 10 min shows "Stopped early", with no badge and no round [O]. Badges now start at 0/18, and the first two arrive after a real session [O]. |
| 4 | Three art directions | **Open** | Unchanged: the ink-outline landing vs the soft low-poly world vs the rendered furniture ([01](screens-v2/01-landing-hero.jpg) vs [03](screens-v2/03-my-land-first-view.jpg), [11](screens-v2/11-shop-hour-locks.jpg)) [O]. |
| 5 | Navigation changes shape per page | **Partly fixed** | Same labels and order everywhere on desktop [O]. On phones the world bar is icons only ([09](screens-v2/09-mobile-my-land.jpg)) [O]. The sidebar (lowercase) and the world bar (Title Case) still differ in style [O]. |
| 6 | Too many numbers | **Fixed** | Points + hours studied. XP, levels and the house score are gone [O]. |
| 7 | Four places to buy the same item | **Partly** | Shop and Storage are out of the main nav. Shop, Build, Exterior Studio and Upgrades still all sell things [O]. |
| 8 | Social built for a crowd that doesn't exist | **Fixed for launch** | Friends = study rooms + friends list only [O]. |
| 9 | Backend never run live | **Open** | Migrations 0024 and 0025 are added but not applied. No live two-account test yet [O]. |
| 10 | 8-step onboarding with an unused step | **Fixed** | 4 screens: name, buddy, age, your land ([02](screens-v2/02-onboarding-age.jpg)) [O]. |

## 2. New-user journey, re-walked (14 Dec) [O]

| Step | What happens now | Remaining friction |
|---|---|---|
| Landing | Same strong hero and live timer demo. | Headline still says **"Belong."** Chapter 6 still promises *"Visit friends' homes, swap gifts, grow a garden together"*, and gifting and club gardens are now hidden ([ChapterTown.tsx:258](../../src/pages/public/landing/ChapterTown.tsx)). That's a promise the app doesn't keep. |
| Onboarding | Name → buddy → age → reveal. About 45 seconds. The reveal text is readable. | Fine. The age screen also explains the default timer lengths, which is good. |
| My Land | Labelled world bar (My Land · Focus · Friends), the "Next · Complete a focus session" chip, and an hours ring showing **"0h"**. | "0h" means nothing to a newcomer and has no label. "Grow land" and "Exterior" are offered before you own a single floor tile. |
| Focus | Big timer, **"What are you studying?"** chip (new: subjects can be added inline), "+25" reward preview. | Good. The subject chip is the right lightweight link between planning and focus ([04](screens-v2/04-focus-subject-chip.jpg)). |
| Finishing 25 min | "Well done! +25 points · +25 min" and the cake finishes ([05](screens-v2/05-focus-reward-25min.jpg)). | The line "18 of 18 toward cozy 3×3 first room floor" should just say "Ready to build". |
| Go build it | Opens Build → Foundations. No second dialog any more (fixed). | No ghost room and no "drag here". 12 tool categories + 3 storeys + Inside/Outside + Walls peek on day one ([06](screens-v2/06-build-after-go-build-it.jpg)). |
| Top bar after the first session | Still **"0h"**, while Progress says "25 min" ([07](screens-v2/07-progress-hud-0h-after-25min.jpg)). | The first session looks like it counted for nothing. Show minutes below 1 h ("25m"). |
| Shop | Lock chips now read "2 h studied", "5 h studied", "10 h studied" ([11](screens-v2/11-shop-hour-locks.jpg)). | Clear. Still ~195 items and 17 category chips. |
| Progress | Today, week, charts, **Subjects** (new), calendar, Study Wrapped, breaks, plus Insights and Points tabs. | Nine blocks on one page. The subjects card is the most useful new one. |
| Planner | Unchanged: 7 tabs, 6 filters, priority + subject filters ([08](screens-v2/08-planner.jpg)). | Over-scoped for a launch product (see §5). |
| Settings | 6 sections, **89 controls, 22 toggles, a 4,177 px page** (measured in the DOM). | Too long. Most people need theme, sounds, timer lengths and privacy. |
| Friends (signed out) | "Sign in for friends", create account / sign in. | Honest. With switches on, the hub has only Study together + Your friends. |
| Phone (375 px) | My Land works. The bottom bar is icons only. The next-step chip is cut off ("Lay your fi…") ([09](screens-v2/09-mobile-my-land.jpg)). | **The hours ring is hidden on phones** (`max-sm:hidden`), so the unlock system is invisible there. Build is usable ([10](screens-v2/10-mobile-build.jpg)); drag-to-build on touch wasn't tested. |

## 3. What to remove (still)

Already switched off: Town, discussions, clubs, messages, gifting, showcases, XP, levels, house score, onboarding goals.

| Remove / hide next | Why |
|---|---|
| **Background community connections while Social features are off.** `CommunityLive` still counts unread messages and keeps a live connection, and the community presence beacon still runs for signed-in users ([CommunityLive.tsx](../../src/features/community/CommunityLive.tsx), [presence.ts](../../src/features/social/presence.ts)) [O in code; not run live]. | Hidden features still cost server connections and requests. Gate them on the same switches. |
| **Landing promises for hidden features** ("swap gifts", "grow a garden together", the "Belong." headline). | Truth in marketing. Rewrite chapter 6 around visiting a friend's house and studying side by side. |
| **Planner Day / Week / Month / Exams / Notes tabs** (keep Tasks + Subjects). | Calendar apps do this better. Every tab is upkeep [A]. |
| **Separate Upgrades page.** Fold permits into Build (Floors already says "needs a permit"). | Duplicate purchase path [O]. |
| **6 of 9 focus activities for launch** (3 free stay). | Each one is costly custom animation [A]. Plus can reintroduce them later. |
| **Study Wrapped and badge share cards** (postpone). | Marketing nice-to-haves. |
| **Half of Settings.** Move advanced items behind "More settings". | 89 controls [O]. |

## 4. Biggest remaining sources of confusion

1. **What to do after the first session.** The builder is a blank canvas with expert tools [O].
2. **"0h"**: a number with no label, which stays at 0 for the first hour [O].
3. **Where to buy.** Build, Shop, Exterior and Upgrades [O].
4. **Grow land / Exterior** offered before there's a house [O].
5. **Landing vs app.** The landing promises gifts and a shared garden; the app has neither [O].
6. **Two "togethers" on Focus.** The Focus top bar's "Study together" button vs Friends → Study together. Same thing, two entry points [O, from v1, still true].

## 5. What to combine (updated)

| Merge | Recommendation |
|---|---|
| Shop + Storage + Upgrades + Exterior → **Build** | Still the biggest one. Build gets a "Catalogue" view; Exterior becomes Build → Outside; permits are sold inline. |
| Planner ↔ Focus | **Started well** with the subject chip. Next: pick a *task* in the same chip; cut the Planner to Tasks + Subjects. |
| Progress + Badges → **Journal** | Still recommended. Badges already show hours studied, so merging is natural. |
| Avatar + Companions → "Me & buddy" | Still recommended. |
| Friends' two room entry points | Keep one: Friends → Study together. The Focus button can open the same sheet. |

## 6. What to add (only what earns its place)

| Addition | Problem it solves | Effort | When |
|---|---|---|---|
| **First-room guide.** After the first real session, show a ghost 3×3 room; "Lay your first floor (6 points)", then walls, door and roof, each as one tap. | The blank-canvas builder [O] | M | **Now** |
| **Minutes in the hours ring below 1 h, and a label.** "25m", then "1h". Hover/tap: "Hours studied unlock new pieces". Show it on phones. | The "0h" confusion; invisible on mobile [O] | S | **Now** |
| **"Ready to build" wording** for affordable goals | "18 of 18 toward…" [O] | S | **Now** |
| **Companion reacts to you** (greets you on return, cheers after a long session, naps on rest days; no guilt) | The companion is still decorative [A] | M | Phase 2 |
| **Room templates** (cozy 3×3, reading nook, garden corner) | Building effort vs reward [A] | M | Phase 2 |
| **Invite a friend to a session by link** (rooms exist; make the link the hero) | Social without a crowd [A] | S–M | Phase 3 |
| **Scheduled study sessions with friends.** You raised this. A room with a start time and an invite link is the simplest version that fits: no calendar sync, no recurring events at first. | Studying *with* friends needs a time to meet [A] | M | Phase 3, after live rooms are tested with two real accounts |
| **Accessibility pass** (contrast, keyboard in Build, screen-reader timer, reduced-motion default from the OS) | Not yet done | M | Phase 2 |

## 7. Gameplay loop, now

- **Rewards** now feel earned. Points arrive only for real sessions, and time is visible ("+25 min") [O].
- **Progression** is legible in the Shop ("5 h studied"), but not on Home, and not on phones [O].
- **Unlock pacing** [A]: first unlocks at 2 h and 5 h, so roughly 5 and 12 sessions. That's reasonable. The 120 h top tier is a long-term goal, not pressure. The economy still caps daily points, and nothing punishes rest days [O].
- **Creative goals** are still missing: no "projects" with a target picture. Room templates (§6) cover this.
- **The companion** is still mostly decorative. It is the cheapest emotional win available.
- **No pressure:** no streaks, no wilting, rest days are welcome. Keep it that way.

## 8. Free vs Plus (updated)

The model is honest [O]: points are equal on both plans, nothing is taken away on downgrade, and under-13s never see checkout. Changes since v1: plan copy no longer promises hidden features [O].

| | Free | Plus | Notes |
|---|---|---|---|
| Focus, timer, subjects, tasks | ✔ | ✔ | Keep free. |
| Hours-studied unlocks | ✔ same pace | ✔ same pace | Never sell unlock speed. |
| Building, land, standard catalogue | ✔ | ✔ | |
| Plus collections, coats, extra wardrobe | — | ✔ | Good, purely cosmetic. |
| Focus activities | 3 | 9 | Fine, but only once the 9 exist in one consistent style. |
| Study rooms | up to 6 | up to 12 + 9 places | **Unverified live.** Don't sell this until two-account tests pass. |
| Progress history | 90 days | 1 year + insights | Still recommend **full history free**, insights Plus. It's the user's own data [A]. |
| Trial | none | — | Add one 7-day trial offered after the 5th real session, never in onboarding. |

**Timing:** keep Plus off at launch, or "coming soon", until the core is validated [A].

## 9. UI / visual (updated)

Unchanged since v1, and still the biggest craft issue [O]: three art directions. The plush ink characters and landing; the soft low-poly isometric world; the rendered furniture sprites.

- **Ponpon Mania lesson** [O, v1 screenshot]: a few flat colours, one framed illustration, almost no interface chrome. Inside the app, the closest screen to it is now Focus ([05](screens-v2/05-focus-reward-25min.jpg)). Use it as the model for the other pages.
- **Containers.** Planner, Progress and Settings are still card-in-card on top of an animated world, with a mascot in the corner ([08](screens-v2/08-planner.jpg)). Pick one: world *or* panels.
- **Type.** The heavy outlined display titles on every page ("Planner", "Progress", "Badges") read childish when repeated. Keep them for moments (reveal, "Well done").
- **Label style.** Sidebar labels are lowercase ("my land"); the world bar uses Title Case ("My Land"). Pick one.

## 10. Community & multiplayer (updated)

Launch set: **friends + invite + study rooms**. That's the right size [A]. Before turning any of it on publicly, run the **two-account live test** listed in KNOWN_LIMITATIONS [O]. Keep safety features (age groups, report, block, contact filter) regardless.

Honest early-community ideas (no fake users): (1) "bring a friend" first; (2) a team-hosted weekly study hour, announced in advance and really hosted; (3) only show presence counts once they are above zero. The dev demo data stays dev-only and labelled [O].

## 11. Technical complexity (updated)

| Area | Now | Recommendation |
|---|---|---|
| Hidden features | Code and routes stay; lazy-loaded so not downloaded until visited [O] | Fine for now. Also gate their *background* connections (§3). |
| Migrations | 25 files; 0024 + 0025 not applied live [O] | Apply them together with this app build on a staging project, then run the two-account tests. |
| Tests | 201 pass, including a database test that server and client agree on unlock hours [O] | Keep adding one database test per economy rule. |
| `coin_wallets.xp` now holds minutes | A naming trap [O] | Rename the column in a later migration. |
| Bundle | v1: 628 KB main JS, 472 KB charts [O] | Replace recharts with simple SVG bars (Progress needs about 3 charts). |
| Mobile | Phone layout works; the hours ring is hidden on phones [O] | Show it on phones; test touch building on a real device. |

## 12. Competitors

| Product | What it does well | Where it gets complex | Lesson |
|---|---|---|---|
| **Forest** [R] | One mechanic: a tree grows while you focus and dies if you leave. Coins can fund real trees (Pro/Plus users, up to 5). | The real-tree layer is separate from the core. | One visible result per session. Make each session change the house visibly. |
| **Finch** [R] | A pet bird you care for by doing small self-care tasks; free with an optional Plus tier and a 7-day trial. | Plus contents are not clearly listed publicly. | The companion *is* the product. Make the StudyLand buddy react. List Plus contents plainly; StudyLand already does. |
| **Spirit City: Lofi Sessions** [R] | Room + timer + to-do + journal; spirits attracted by decorating. Overwhelmingly positive on Steam. | Reviewers' main criticism is thin content. | Proves the "cozy room + focus" market. StudyLand's build-it-yourself house is deeper; it needs polish more than breadth. |
| **FocusTown** [R] | Focus timer + an Animal Crossing–style space with café/library rooms; coins for avatar items; ads + subscription + coin purchases. | Mixed monetisation. | **Closest competitor to StudyLand's town and café.** That's another reason to lead with *building your own home*, not with a shared town. |
| **Study Together** [R] | Discord-based rooms; public rooms historically "cameras on, no microphones". | Moderating strangers. | StudyLand's "no cameras, no voice" rooms are a calmer, safer angle for teens. |
| Animal Crossing / Township / Pocket Love [K] | Slow unhurried progress (AC); strong decorating satisfaction. | Timers, energy and monetisation pressure (Township, Pocket Love). | Copy the pace, never the pressure. |

**Distinct identity:** *the focus app where you build your own home, piece by piece, unlocked by real hours of study, with a plush buddy beside you.* Nobody above combines construction freedom with hours-based progress [A].

## 13. Feature matrix (current state)

1–5 scores (5 = best; for complexity and maintenance, 5 = heaviest). Judgement calls based on §2.

| Feature | Value | Core | Clarity | Visual | Complexity | Maintenance | Premium | Launch | **Verdict** | Why |
|---|---|---|---|---|---|---|---|---|---|---|
| Focus timer | 5 | 5 | 5 | 4 | 2 | 2 | 2 | 5 | **KEEP** | Clear, honest rewards now. |
| Subjects on Focus (new) | 4 | 4 | 5 | 4 | 2 | 2 | 1 | 4 | **KEEP** | Light link from planning to focus; feeds Progress. |
| Study Points | 5 | 5 | 4 | 4 | 2 | 2 | 1 | 5 | **KEEP** | One spendable currency. |
| Hours studied (new) | 5 | 5 | 3 | 3 | 2 | 2 | 1 | 5 | **IMPROVE** | Right idea; "0h", no label, hidden on phones. |
| Build mode | 5 | 5 | 2 | 4 | 5 | 4 | 3 | 5 | **SIMPLIFY** | Guided first room, progressive tools. |
| Land growth | 3 | 4 | 3 | 3 | 3 | 2 | 1 | 3 | **SIMPLIFY** | Hide until a house exists. |
| Exterior Studio | 3 | 3 | 3 | 4 | 3 | 3 | 4 | 2 | **MERGE** | Into Build → Outside. |
| Upgrades page | 2 | 3 | 2 | 2 | 1 | 1 | 1 | 2 | **MERGE** | Permits inline in Build. |
| Shop | 4 | 4 | 4 | 3 | 2 | 3 | 4 | 3 | **MERGE** | As Build's catalogue. Hour locks are clear. |
| Storage | 2 | 3 | 2 | 3 | 1 | 1 | 1 | 1 | **MERGE** | Already inside Shop. |
| Avatar editor | 3 | 3 | 3 | 4 | 3 | 3 | 4 | 3 | **MERGE** | With companions; out of onboarding (done). |
| Companions | 5 | 4 | 4 | 5 | 2 | 3 | 4 | 5 | **IMPROVE** | Add reactions. |
| Focus activities (9) | 3 | 3 | 4 | 4 | 4 | 4 | 3 | 2 | **SIMPLIFY** | 3 at launch. |
| Sound mixer | 4 | 4 | 4 | 3 | 2 | 2 | 3 | 4 | **KEEP** | |
| Planner (7 tabs) | 3 | 3 | 2 | 3 | 4 | 4 | 2 | 3 | **SIMPLIFY** | Tasks + Subjects. |
| Progress | 4 | 4 | 3 | 3 | 3 | 3 | 3 | 4 | **SIMPLIFY / MERGE** | 9 blocks; merge with Badges. |
| Badges (18) | 3 | 3 | 4 | 4 | 2 | 2 | 1 | 3 | **KEEP** | Now earned honestly. |
| Settings | 4 | 3 | 2 | 3 | 3 | 3 | 1 | 4 | **SIMPLIFY** | 89 controls; add "More settings". |
| Notifications page | 2 | 2 | 3 | 3 | 2 | 2 | 1 | 2 | **SIMPLIFY** | A bell dropdown is enough. |
| Onboarding (4 screens) | 5 | 5 | 5 | 4 | 2 | 2 | 1 | 5 | **KEEP** | Done. |
| Landing page | 4 | 5 | 4 | 4 | 4 | 3 | 3 | 5 | **IMPROVE** | Remove promises for hidden features; calm the palette. |
| Friends + invites | 4 | 4 | 4 | 3 | 3 | 3 | 1 | 4 | **KEEP** | Needs a live test. |
| Study rooms (small) | 4 | 4 | 3 | 4 | 4 | 4 | 4 | 4 | **KEEP, verify** | Untested live. |
| Café 18 seats / Plus places | 3 | 3 | 3 | 5 | 5 | 5 | 4 | 1 | **POSTPONE** | |
| Town (live) | 2 | 2 | 2 | 4 | 5 | 5 | 2 | 1 | **POSTPONE** | Hidden. |
| Discussions, clubs, messages, gifting, showcases | 2 | 2 | 3 | 3 | 4 | 5 | 1 | 1 | **POSTPONE** | Hidden. |
| Moderation / report / block | 3 | 3 | 4 | 3 | 3 | 3 | 1 | 5 | **KEEP** | Required for any social. |
| Plus billing | — | 2 | 4 | 4 | 4 | 3 | 5 | 2 | **POSTPONE** switch-on | |
| Study Wrapped / share cards | 2 | 2 | 4 | 4 | 2 | 2 | 2 | 1 | **POSTPONE** | |
| First-room guide | — | 5 | — | — | 3 | 2 | — | 5 | **ADD** | |
| Hours ring fixes | — | 5 | — | — | 1 | 1 | — | 5 | **ADD** | |
| Companion reactions | — | 5 | — | — | 3 | 2 | 3 | 4 | **ADD** | |
| Scheduled sessions with friends | — | 4 | — | — | 3 | 3 | 2 | 2 | **ADD later** | After live rooms work. |
| Accessibility pass | — | 4 | — | — | 2 | 2 | — | 5 | **ADD** | |

## 14. Recommended structure

- **Navigation:** My Land · Focus · Friends, with Shop/Planner/Progress/Badges on the shelf. That's in place [O]. Next step toward the target: **My Land · Focus · Friends · Journal**, with Shop inside Build and Badges inside Journal.
- **Onboarding:** done. Add the first-room guide *after* the first real session.
- **Launch list:** Focus (+ subjects, sounds, 3 activities) · Study Points + hours unlocks · My Land with Build (guided first room, permits inline) · 5 companions with reactions · basic avatar · tasks · Journal · friends + invite + small rooms (after the live test) · safety · accessibility · data export/deletion.
- **After launch:** Plus collections and places, larger rooms, scheduled sessions, Town (static then live), showcases, DMs between friends, timelapse.

## 15. Prioritised plan

| # | Phase | Item | Priority | Impact | Effort |
|---|---|---|---|---|---|
| 1 | **1 · finish** | Hours ring: minutes below 1 h, a label, visible on phones | P0 | High | S |
| 2 | 1 | Landing: remove the gift/garden promises; rethink "Belong." | P0 | Med | S |
| 3 | 1 | Gate community background connections on the launch switches | P1 | Med | S |
| 4 | 1 | "Ready to build" wording; one "Study together" entry point | P1 | Low | S |
| 5 | 1 | Apply 0024 + 0025 to staging; run the two-account room test | P0 before social ships | High | M |
| 6 | **2 · core** | First-room guide + room templates | P0 | High | M |
| 7 | 2 | Hide Grow land / Exterior until there's a house | P1 | Med | S |
| 8 | 2 | Merge Upgrades + Exterior + Shop into Build | P1 | High | M–L |
| 9 | 2 | Companion reactions | P1 | High | M |
| 10 | 2 | Art direction: one style for world, furniture and characters | P0 decision / P1 work | High | L |
| 11 | 2 | Calm pages: one background, fewer cards, display type for moments only; one label case | P1 | Med | M |
| 12 | 2 | Planner → Tasks + Subjects; Settings → essentials + "More" | P1 | Med | M |
| 13 | 2 | Progress + Badges → Journal | P2 | Med | M |
| 14 | 2 | Accessibility pass | P0 | Med | M |
| 15 | **3 · social & Plus** | Invite-by-link as the hero of Friends | P1 | High | S–M |
| 16 | 3 | Scheduled study sessions (room with a start time + link) | P2 | Med | M |
| 17 | 3 | Plus: 2–3 content kinds, trial after session 5, full history free | P2 | Med | M |
| 18 | **4 · later** | Town, café, showcases, DMs, clubs, events, if real users ask | P3 | ? | L |

## 16. Final report

**Top 10 problems now**
1. No guided first build after the first session [O].
2. Three art styles; the landing and the app look like different products [O].
3. Hours studied: "0h" with no label, and invisible on phones [O].
4. Four purchase places (Build, Shop, Exterior, Upgrades) [O].
5. Landing promises hidden features (gifts, shared gardens, "Belong.") [O].
6. Backend, migrations 0024/0025 and live rooms are untested live [O].
7. Planner (7 tabs) and Settings (89 controls) are over-scoped [O].
8. The companion doesn't react to you [O/A].
9. Hidden social features still run background connections [O in code].
10. Pages stack world + panels + mascot + cards; childish repeated display titles [O].

**Remove:** landing promises for hidden features · Planner Day/Week/Month/Exams/Notes · separate Upgrades page · 6 focus activities for launch · background connections for hidden features.
**Simplify:** Build (progressive), Settings, Progress, land growth, room types.
**Combine:** Shop/Storage/Upgrades/Exterior → Build · Progress + Badges → Journal · Avatar + Companions · one study-together entry.
**Improve:** hours ring, landing, companions, visual consistency, the "Ready to build" moment.
**Add:** first-room guide, room templates, companion reactions, accessibility pass, later scheduled sessions with friends.
**Strongest now:** the Focus screen and its honest rewards · build-it-yourself homes with hours-based unlocks · plush companions · the 4-screen onboarding · fair Plus design · safety and age protections · the subject chip.
**Weakest now:** the first-build moment · art consistency · Planner/Settings breadth · the untested live backend.
**Navigation:** My Land · Focus · Friends (now) → My Land · Focus · Friends · Journal (target).
**Plans:** §8. **Launch list:** §14. **Roadmap:** §15.

### Decisions for you
1. **Art direction:** commit to the ink-outline plush style for the world and furniture too? This is the largest piece of work and changes everything visual after it.
2. **Phase 2 start:** begin with the first-room guide + hours ring fixes (small, high impact)?
3. **Landing:** rewrite chapter 6 and the "Belong." headline now, or keep it while social is hidden?
4. **Scheduled sessions with friends:** after the live two-account room test (recommended), or before?

---

### Sources [R]
- [Finch: Self-Care Pet, App Store](https://apps.apple.com/app/1528595748) · [Internet Matters: Finch](https://www.internetmatters.org/advice/apps-and-platforms/wellbeing/finch/)
- [Forest (Wikipedia)](https://en.wikipedia.org/wiki/Forest_(application)) · [forestapp.cc](https://forestapp.cc/) · [Forest, App Store](https://apps.apple.com/us/app/id866450515)
- [Spirit City: Lofi Sessions, Steam](https://store.steampowered.com/app/2113850/Spirit_City_Lofi_Sessions/) · [Game8 review](https://game8.co/articles/reviews/spirit-city-lofi-sessions-review) · [Gamers Heroes review](https://www.gamersheroes.com/honest-game-reviews/spirit-city-lofi-sessions-review/)
- [Focus Town: Study With Friends, App Store](https://apps.apple.com/us/app/-/id6758457625) · [36Kr on FocusTown monetisation](https://eu.36kr.com/en/p/3848125199766532)
- [Her Campus on Study Together](https://www.hercampus.com/?p=227955)

---

## Phase 2 status (14 Dec 2026)

Done:
- **Guided first room** ([starterRoom.ts](../../src/features/house/starterRoom.ts)). Build shows a "Your first room · step n of 4" card: floor → walls → front door → roof. "Show me" loads the step into Build's existing preview-and-confirm bar, so the player always sees the cost and confirms. The whole room costs 93 points: roughly the welcome gift plus one session, with a few points left for a desk once badges pay out. If points are short, the card says how many and links to Focus. "I'll build my own way" hides it, and anyone who started building elsewhere is never steered. Checked end to end in the browser on a fresh guest.
- **Hours ring:** shows minutes during the first hour ("25m"), then hours, with a "studied" label on desktop, and it is now visible on phones.
- **"Ready to build"** replaces "18 of 18 toward…" on both reward screens, and the first goal is now "the floor of your first room", matching the guide.

Next in Phase 2 (§15): hide Grow land / Exterior until a house exists, merge Upgrades/Exterior/Shop into Build, companion reactions, the art-direction decision, calmer pages, a trimmed Planner and Settings, and the accessibility pass.
