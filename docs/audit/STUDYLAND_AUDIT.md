# StudyLand — Product Audit & Simplification Plan

*13 Dec 2026 · audit only: nothing in the product, database or design was changed.*

## How to read this

Every finding carries one of three tags:

- **[O] Observed.** I saw it in the running app (local dev build, fresh guest, 1366×820) or read it in the code. Screenshots are in [`screens/`](screens/). Code references are clickable.
- **[A] Assumption.** My product judgement about how users are likely to react. It has not been tested with users. There is no analytics or user feedback behind any of it.
- **[K] Background knowledge.** What competitors do, from general product knowledge. I did not re-check these apps this session. Treat them as directions to check, not facts.

**What I could not test.** I did not create an account, because that needs your OK. So I reviewed sign-up, live study rooms, friends, messages, clubs, gifting and checkout through the code and the clearly labelled dev demo only. The repo's own [KNOWN_LIMITATIONS.md](../KNOWN_LIMITATIONS.md) says the Supabase backend, realtime rooms and live town have **never run against a live project**. I also couldn't finish a full 25-minute session, so I ended one early.

---

## 0. The verdict in one paragraph

StudyLand has a genuinely distinctive core: **a focus timer whose minutes turn into a little house you build yourself, with a plush companion keeping you company.** Around that core, the product has grown into roughly ten products at once: a Sims-style construction game, a Notion-style planner, a social network with six sections, a live MMO town, an 18-seat multiplayer café, a gifting economy, clubs with events, an exterior design studio, an avatar wardrobe and a 4-tier subscription catalogue. There are no users yet, and the live backend has not been run. **The biggest risk is not a missing feature. It is that a new user can't tell what to do, and the team can't maintain what already exists.** My recommendation: launch with **Focus → Points → Build → Companion** done beautifully, add **one** simple way to study with friends, and freeze or hide the rest until real users ask for it.

---

## 1. The core product

| Question | Answer |
|---|---|
| Main reason to use it | To make starting a study session feel nicer, and to have something visible to show for it (your house). [A] |
| Is the core value immediately clear? | **On the landing page, yes**: "Study. Build. Belong." plus the "Make every study session count" chapter explain it well. [O] **Inside the app, no.** You land on an empty fenced lawn with 14 controls and no clear first action except a small "Next · Complete a focus session" chip ([05](screens/05-my-land-first-view.jpg)). [O] |
| What makes it different | You *build the house yourself*, tile by tile, from study time. Forest grows a tree and Finch grows a pet [K]. StudyLand's creative building + plush companion is a real, ownable angle. [A] |
| Too many competing features? | Yes. 23 app routes ([App.tsx](../../src/app/App.tsx)), 6 social tabs, 7 planner tabs, 12 build categories, 17 shop categories, ~195 catalogue items, 23 DB migrations. [O] |
| Does the game support or distract? | Building supports it, as long as building is the reward *after* studying. Town, clubs, gifting, wardrobe and exterior studio compete with studying for attention and for development time. [A] |
| What would bring people back | The house visibly changing after each session, the companion reacting to *you*, and a friend studying at the same time. [A] |
| Solving too many problems? | Yes. It is trying to be a planner, a timer, a game, a social network and a virtual world at once. |

**Positioning recommendation.** *"A cozy focus timer where every session builds your home."* Social is a supporting layer ("study next to a friend"), not a third pillar. Drop "Belong" as a headline promise until there is a community to belong to. [A]

---

## 2. New-user journey (observed)

| Step | What happened [O] | Friction |
|---|---|---|
| First load | A full-screen world loader plays on every hard load (~4 s each time in dev; the dev build is slower than production). | Feels slow on every refresh or deep link. [A] |
| Landing | Strong. Clear headline, live "try a timer" demo, honest pricing ([01](screens/01-landing-hero.jpg)). | The hero is the most saturated screen in the product: sky-blue sunburst + yellow display type. That's far from the Ponpon reference's restraint (see §9). |
| Onboarding | **8 screens before any value**: welcome → name → buddy → full avatar editor → land view → goals → rhythm + age → reveal. | Too long. The avatar step is a full editor: 6 tabs, 13 pose chips, and Plus-locked hairstyles already showing on step 3 ([02](screens/02-onboarding-avatar.jpg)). Its **Next button is below the fold** at 1366×820. |
| Goals step | "What would you like to grow?" with 6 options. | **Saved but never used anywhere.** `profile.goals` is written in [game.ts:148](../../src/stores/game.ts) and read by nothing. Remove it or use it. [O] |
| Rhythm step | Focus length, break length, daily goal, age group ([03](screens/03-onboarding-rhythm.jpg)). | Three decisions a new user has no basis for. Default them and keep only age group, which is a safety requirement. |
| Reveal | "Welcome to your little world" + 60-point gift. | The subtitle is white text on pale green and nearly unreadable ([04](screens/04-onboarding-reveal-low-contrast.jpg)). Accessibility fail. [O] |
| My Land | Empty lawn. Icon-only nav pill, HUD, zoom controls, "build / Grow land / Exterior", "Today", mini-timer ([05](screens/05-my-land-first-view.jpg)). | No guided first build. "Grow land" and "Exterior" mean nothing yet: you own zero walls. |
| First focus | The timer is clear, and the reward preview "+25" is excellent ([06](screens/06-focus-idle.jpg)). | No "what are you working on?". The Planner is disconnected. |
| Ending early (7 s) | **"Well done!" +0 points, +0 XP**, *and* the "First Steps" achievement fires ([07](screens/07-focus-7s-well-done.jpg)). Navigating to Build then shows a **second** dialog: "You did it! 0 min of focus. Mochi is proud of you." ([08](screens/08-build-0min-dialog.jpg)). | Celebrating 0 minutes devalues every real reward. That 7-second session also counted as a "Balanced week" day (1/4) and "Sessions: 1" next to "0 min" on Progress ([15](screens/15-progress-0min-1-session.jpg)). Cause: focus days count any session ([engine.ts:179](../../src/features/engine.ts)). [O] |
| Build | Drag to lay floor → cost chip "3 × Honey Oak Planks · 6" → "build it". Works, and the confirm step is good ([09](screens/09-build-mode.jpg)). | 12 tool categories + 3 storeys + Inside/Outside + "Walls: peek" + select/erase/hand tools on day one. The drag also moved the camera. The balance went *up* after spending (70 → 74) because an achievement paid out silently. Confusing. [O] |
| Badges | 3 of 19 earned in the first two minutes, one of them for a 7-second session ([16](screens/16-badges-3-of-19.jpg)). | Achievements feel cheap from the start. [A] |
| Town | Pretty, but 0 online, empty lots, "Exploring offline" ([10](screens/10-town.jpg)). | No reason to be here on day one. "Your home" in Town and "My Land" look like two homes. [A] |
| Together | Signed out: a sign-in wall ([11](screens/11-together-signed-out.jpg)). Demo: 6 tabs, 11 discussion "corners" ([12](screens/12-together-discussions-demo.jpg)). | One page, three names: nav "together", route `/community`, eyebrow "The Town Commons". Eleven channels for zero users will look abandoned. [O]/[A] |
| Shop | ~195 items, 17 category chips, a shelf metaphor ([13](screens/13-shop.jpg)). | The same items can be bought in Shop, the Build palette, Exterior Studio and Upgrades. That's four purchase paths. [O] |
| Plus | Clear, honest page, no dark patterns, nice preview scene ([17](screens/17-plus.jpg)). | The comparison lists ~30 lines. Most of the value is cosmetic, which is fine, but it is spread across 8 kinds. |
| One-time premium trials | **Not found.** There is no trial or "try once" mechanic in the code, only a `trialing` subscription status. [O] | If you believed this exists, it doesn't yet. |

**Layout inconsistency [O].** The navigation changes shape by page. My Land, Town and Focus use a floating icon pill without labels. Together, Shop, Planner and the rest use a full labelled sidebar. The top-right HUD differs too: level + points + bell on one, and XP leaf + points + moon + bell on another. Users will feel like they're switching apps. ([AppLayout.tsx:32](../../src/components/layout/AppLayout.tsx))

---

## 3. What to remove (or hide until after launch)

"Remove" here means **switch off in the UI and stop maintaining**. Nothing needs to be deleted from the repo or the database yet.

| Remove / hide | Why | Improvement |
|---|---|---|
| **Onboarding goals step** | Collected and never used. [O] | −1 screen and one fewer broken promise. |
| **Onboarding rhythm choices (keep age)** | Defaults (25/5, no goal) are fine. Users can change them later. | −3 decisions before value. |
| **Point gifting & item gifting** (`0012_gifting.sql`, GiftDialog) | It is a currency-transfer system, so it needs allowances, abuse checks and minor-safety rules, and it creates pressure to give. It has little value with no friends on the platform. [A] | Removes a fraud and abuse surface, plus a whole economy rule set. |
| **Study clubs + club events + club building projects** (ClubsTab 437 lines, Events.tsx) | Clubs only work at scale. An empty club list signals a dead product. [A] | −1 tab, less moderation load. |
| **Community discussion corners** (11 channels) | Forum features need a critical mass of users. Keep one feed at most (see §10). | Avoids "ghost town" first impressions. |
| **Live multiplayer Town** (presence, walking avatars, `0007/0008/0015` realtime) | The hardest infra in the app, never tested live, with spoofable broadcasts (KNOWN_LIMITATIONS). And it has little value at low user counts. Keep Town as a *static* neighbourhood view if you like it. | The biggest cut in realtime cost and risk. |
| **Exterior Studio as a separate page** | Paint, wall material, roof style, roof colour, doors, windows and decorations are already build categories. [O] | Fold its best parts into Build → Outside. |
| **Upgrades page** (`/app/upgrades`) | Land and permits are also in Shop ("Land & permits →") and in Build → Land. [O] | One place to grow land. |
| **"House score"** | A fourth progress number (with points, XP/level and land tier), seen only inside an achievement ("26/300"). [O] | Fewer numbers. |
| **XP as a separately displayed currency** | Users see Study Points *and* XP *and* Level. XP only gates items by level. [O] Consider one currency, with unlocks tied to *total minutes studied* ("unlocks at 10 h"). | Easier to understand, and more honest about what you're rewarding. |
| **9 → 3 animated focus activities for launch** | Each activity is custom animation work. Users choose one and keep it. [A] | Less art to keep consistent. |
| **Study Wrapped / badge share cards** | Nice-to-have marketing. Postpone, don't delete. | Less surface. |
| **Dev pages** | Already tree-shaken from production. [O] | Fine as they are. |

## 4. Biggest sources of confusion

1. **My Land vs Town.** Two worlds with the same art and camera, and your house appears in both. *Fix:* Town is "the neighbourhood" you visit; My Land is "home". Or merge them: Town is just zooming out from your plot.
2. **Together vs Community vs Town Commons.** Three names for one page. Pick one word (**"Friends"** at launch).
3. **Creating or joining a study room.** Rooms live inside Together → "study rooms", but Focus also has a "Study together" button. That's two entry points with different mental models. [O]
4. **Currencies and numbers.** Points, XP, Level, house score, land tier, achievement points, plus daily caps per activity. The README economy table has 8 earning rules. [O]
5. **Buying vs placing.** Shop buys into Storage; Build both buys and places; Storage shows what you own. The model "available = owned − placed" is clever but invisible. *Fix:* buy-in-place only. Remove Storage from the nav.
6. **Celebrations that don't match rewards.** 0-minute "Well done", two completion dialogs, and achievements for nothing. [O]
7. **Free vs Plus.** It is clear on the Plus page, but locks appear during onboarding, before the user has any reason to care. [O]
8. **Navigation chrome changes per page** (see §2).

Applying the laws: **Hick's** means 5 primary + 4 secondary nav items plus 6 social tabs is too many choices for a first week. **Jakob's** means people expect one persistent nav, and a pill that becomes a sidebar breaks that. **Progressive disclosure** means storeys, stairs, roofs, land expansion and exterior should unlock *as you reach them*, not all show on day one.

## 5. What to combine

| Merge | Recommendation |
|---|---|
| Community + Together | **Yes.** One "Friends" hub: friends list, invite link, "study with me" room. Nothing else at launch. |
| Shop + Storage (+ Upgrades + Exterior) | **Yes.** Shopping happens *inside Build*. A "Catalogue" browse view can stay as a tab of Build. |
| Planner + Focus | **Yes, lightly.** Focus gets a single "What are you working on?" field, picked from today's tasks. Cut the Planner down to Tasks + Today (drop Day/Week/Month/Exams/Subjects/Notes for launch). Calendar apps already do the rest better. [A] |
| Progress + Badges | **Yes.** One "Journal" page: this week's minutes, the house timeline, badges underneath. |
| Avatar + Companions | **Yes.** One "Me & Mochi" wardrobe sheet, opened by tapping your character. |
| Town + My Land | **Shared navigation, yes. Shared purpose, decide.** My recommendation: My Land is home, Town is post-launch. |

## 6. What to add (only what earns its place)

| Addition | Problem solved | Why it supports the core | Effort | When |
|---|---|---|---|---|
| **First-build guided moment.** After the first real session: "You earned 25. Lay your first floor →" with a ghosted 3×3 outline to fill. | Empty lawn, no obvious next step [O] | Closes the loop on day one | S | **Now** |
| **"Next unlock" card.** One line: "12 more points → a door" / "2 more sessions → your first window". The completion dialog already shows "Growing toward" ([08](screens/08-build-0min-dialog.jpg)); promote it to a persistent element. | Users don't know what to work toward | Makes progression legible | S | **Now** |
| **Companion reacts to real behaviour.** Greets you on return, naps if you're away, cheers for a long session. No guilt, no wilting. | The companion is decorative right now [A] | The most emotional asset you have | M | **Now** |
| **"What are you working on?" on Focus** | Planner and Focus are disconnected | Makes the session intentional | S | **Now** |
| **Invite-a-friend study link** (no account needed for a guest to sit in) | Social is empty at launch | Honest social growth: bring your own friend | M | Phase 3 |
| **House history / timelapse.** "Your home, week by week". | Long-term meaning | Shareable proof of effort | M | Later |
| **Accessibility pass.** Contrast, focus order, a text-only timer mode, reduced-motion default when the OS asks. | Low contrast was observed [O] | Must-have | S–M | **Now** |

Not recommended: more items, more places, more social features, leaderboards, streak freezes.

## 7. The gameplay loop

**Study → Earn → Build → Personalise → Study** is the right loop. The problems are in the execution:

- **Rewards feel inflated early, then flat.** 60 starter points + 3 achievements in two minutes, then 25 per session. A floor tile costs 2–3, a sofa 70, a land block 50+. [O] *Suggestion:* fewer, bigger early milestones, such as "first walls" and "first roof", each tied to a *visible* house change.
- **Rewards for nothing.** Fix the sub-10-minute path: a short "Saved 0:07, sessions over 10 min grow your home" message, no confetti, no achievement, and it doesn't count toward balanced days.
- **Building is powerful but expert-level.** The construction rules (support, storeys, overhangs) are impressive engineering ([layout.ts](../../src/engine/layout.ts)). But a new user needs room templates: "Place a cozy 3×3 room" as one action, then customise.
- **Creative goals.** Add 3–5 optional "projects" ("Reading nook", "Garden with a pond") that show a target picture and what's left. This beats 19 achievements. [A]
- **No pressure.** The economy caps already avoid grind (XP stops after 60 min, daily caps). This is good and rare, so keep it. [O] Keep "rest days are welcome" copy. Avoid streak loss, wilting and FOMO timers.

## 8. Free vs Plus

The current model is honest: no pay-to-win, Study Points equal on both plans, under-13s never see checkout, and nothing is taken away on downgrade ([plans.ts](../../src/game/plans.ts)). [O] That's a strong foundation. Issues:

- **Plus is spread across 8 kinds of content.** That means every new item, place, coat, outfit, sound and activity carries a Plus decision and twice the art. [O]
- **The Plus value depends on features I recommend postponing** (9 study places, 12-person rooms). [O]
- **Locks show too early** (onboarding avatar). [O]
- **No trial exists** (see §2).

**Recommended structure:**

| | Free (forever) | Plus |
|---|---|---|
| Focus | Unlimited timer, all lengths, breaks, 3 activities, basic sounds | All activities, sound mixer presets |
| Home | Full building, all standard pieces, land growth | Seasonal / designer collections (2 at launch, rotate quarterly) |
| Character | Full basic wardrobe, 5 companions | Coats, extra wardrobe |
| Friends | Study-with-a-friend rooms (up to 4), invite links | Larger rooms, premium room places |
| Progress | Full history (don't paywall your own data), journal, badges | Insights (best hours, subject trends) |
| Safety, privacy, accessibility, export, deletion | Always free | — |

**Trials:** add **one** optional 7-day Plus trial offered *after* the 5th real session, never in onboarding. Alternatively, "try this place for one session" in the room picker. Both are simple and non-manipulative. **Price:** $4.99 / $39.99 is reasonable for the category [K]. But launch to Plus only once the core is validated. Your earlier brief mentioned staying free for months; the same logic applies here.

**Move out of Plus:** limiting progress history to 90 days (it's the user's own data, and paywalling it feels punitive [A]).

## 9. UI / visual audit

Three different art directions are in use [O]:

1. **Ink-outline plush cartoon.** Landing, onboarding, companions, Focus ([01](screens/01-landing-hero.jpg), [06](screens/06-focus-idle.jpg)). This is the identity, and it's good.
2. **Soft-shaded low-poly isometric.** My Land, Town, Build ([05](screens/05-my-land-first-view.jpg), [10](screens/10-town.jpg)). No outlines, a different light model.
3. **Rendered "3D-ish" furniture sprites.** Shop and Build palette ([13](screens/13-shop.jpg)). A Kenney-style kit (KNOWN_LIMITATIONS mentions the Kenney Furniture Kit for café decor).

Putting the plush character *inside* the low-poly world (My Land) is where the mismatch shows most. This is the most important visual problem: the landing promises one world and the app delivers another.

**Against Ponpon Mania** ([18](screens/18-ref-ponpon-mania.jpg)): Ponpon uses a 3–4 colour palette (periwinkle, orange, red, cream), one framed illustration, three words of navigation and one button. StudyLand borrows its loader and cloud frame, but then fills every screen with sky, clouds, trees, a peeking panda, cards, chips and tabs. Lessons:

- **One focal illustration per screen.** App pages (Planner, Progress, Badges) render the whole animated world behind a card, plus a mascot in the corner, plus illustrated tabs ([14](screens/14-planner.jpg)). Pick one.
- **Reduce saturation.** The landing hero's sunburst and the pure greens and blues of the world are louder than the reference. Use a limited palette with one accent.
- **Fewer containers.** Pages are card-in-card-in-card (rounded panel → card → chip row → card). Let content sit on paper.
- **Typography.** Bricolage display + Figtree is a good pair [O]. But the display face is used with a heavy drop outline on every page title ("Planner", "Progress", "Badges") and starts to feel childish when repeated. Use it for moments, not for every header.
- **Animation.** Every hard load plays the world loader; every page pans a world camera. Keep motion for rewards and transitions into Focus.
- **Generic patterns.** Pill tabs + 2-word subtitles + emoji-like icon rows are close to "template" UI. The illustration is the differentiator, so let it carry the page and keep the UI plain.

Keep: the plush characters, the panda logo, the timer typography, the reward chip "+25", the shelf metaphor (simplified), and the honest copy voice.

## 10. Community & multiplayer

| Feature | Verdict |
|---|---|
| Friends + invite link | **Essential.** Keep simple. |
| Live study room with a friend (synced timer + presence) | **Essential, simplified.** One room type, up to 4 people, no seat picking, no lighting control. |
| 18-seat café, seat choice, walking | **Postpone.** It's the biggest realtime surface and untested live. [O] |
| Direct messages | **Postpone or reduce to preset reactions.** Free-text DMs between strangers need real moderation, especially with teens. Between accepted friends, it can come later. |
| Discussions (11 corners) | **Replace** with nothing at launch, or one "Small wins" feed of preset-format posts. |
| Clubs, events | **Remove for launch.** |
| House showcases | **Keep as opt-in "share a picture of my house"** (PNG export exists). A gallery can come later. |
| Point sharing / gifting | **Remove.** |
| Shared projects | **Remove** (part of clubs). |
| Online presence | **Friends-only.** No global counter, since "0 online" ([10](screens/10-town.jpg)) is demoralising. |

**With very few users** the Community page *will* feel empty [A]. Honest options: (1) frame social as "bring a friend", not "meet strangers"; (2) show *your* friends' activity only; (3) a team-run weekly "study together" hour that is announced in advance and actually hosted by the team; (4) no fake users. The existing demo data is correctly labelled "Example" and dev-only ([demo.ts](../../src/features/community/demo.ts)) [O]. Keep it that way.

Safety features to keep regardless: age groups, report, block, mute, moderation page, contact-detail filter (rules.ts). [O]

## 11. Technical complexity

| Area | Observation [O] | Recommendation |
|---|---|---|
| Backend | 23 migrations, SECURITY DEFINER functions for economy, gifting, rooms, seats, town and billing. **Not run against a live project.** | Freeze scope. Run the authorisation tests listed in KNOWN_LIMITATIONS before any launch. |
| Realtime | ~11 channel subscriptions: town, community, rooms, presence. Broadcast sender ids are spoofable. | Keep only room presence + timer sync for launch. |
| Rendering | Custom SVG isometric engine + a GLSL sky shader + three world renderers (My Land, Town, café) + the Focus scenes. Big files: `town/art.tsx` 1,982 lines, `furniture.tsx` 2,115, `CafeArt.tsx` 1,338. | Converge on one world renderer and one art style. |
| Bundle | `dist/` is 6.4 MB; main JS chunk 628 KB, charts 472 KB, CSS 208 KB. | Drop recharts for simple SVG bars (Progress needs 2 charts). Lazy-load the world. |
| Assets | `public/sprites` + `sprites-ink` ≈ 2.9 MB: two sprite sets (normal and ink). | Pick one style (see §9). |
| Billing | Paddle with full lifecycle states (past_due, paused, refunded…). Well built. | Keep, but don't switch on until Phase 3. |
| Untested | Playwright e2e never run; live rooms and live town never tested with two accounts. | Highest launch risk. |
| Mobile | Mobile nav exists (4 items). The Build editor on touch isn't validated. [A] | Make Focus + My Land excellent on mobile first. |

## 12. Competitor lessons [K: not re-verified this session]

| Product | What it does well | Where it gets complex | Lesson for StudyLand |
|---|---|---|---|
| **Forest** | One action, one visible result (a tree). Instant to understand. | Coins, real-tree donations and species catalogue are add-ons, not the core. | Your "tree" is the house. Make the per-session change just as visible. |
| **Finch** | A pet whose mood reflects self-care. Gentle, no guilt. | Very large cosmetic shop. | The companion should *respond to you*. That's your retention engine. |
| **Spirit City: Lofi Sessions** | Ambient room + timer + decorating. Calm, premium feel. | Desktop-only. | Proves the "cozy room + focus" market. Your build-from-scratch angle is deeper. |
| **Study Together / FocusTown** | Simple "camera on, study with strangers" rooms. | Moderation of strangers. | If you do strangers, keep it presence-only. No chat is needed to feel accompanied. |
| **Animal Crossing** | Slow, unhurried progression; daily small things. | Not a productivity tool. | Unlock slowly and visibly. Don't front-load the catalogue. |
| **Township / Pocket Love** | Strong decorating satisfaction. | Timers, energy and monetisation pressure. | Avoid their monetisation mechanics entirely. |

**Your distinct identity:** *the only focus app where you build the house yourself, piece by piece, with a plush friend beside you.* None of the above combines real construction freedom with focus time. [A]

## 13. Feature evaluation matrix

Scores 1–5 (5 = best, except complexity and maintenance, where 5 = heaviest). They are judgement calls based on the observation and code reading above.

| Feature | User value | Core relevance | Ease to understand | Visual execution | Tech complexity | Maintenance | Premium potential | Launch importance | **Verdict** | Reason |
|---|---|---|---|---|---|---|---|---|---|---|
| Focus timer | 5 | 5 | 4 | 4 | 2 | 2 | 2 | 5 | **IMPROVE** | Strong. Fix 0-minute celebrations, add "working on". |
| Study Points | 5 | 5 | 3 | 4 | 2 | 2 | 1 | 5 | **SIMPLIFY** | Too many earning rules and companion numbers. |
| XP / Level | 2 | 3 | 2 | 3 | 2 | 2 | 1 | 2 | **MERGE** | Into "hours studied" unlocks. |
| House score | 1 | 2 | 1 | 2 | 1 | 1 | 1 | 1 | **REMOVE** | A hidden fourth metric. |
| Build mode | 5 | 5 | 2 | 4 | 5 | 4 | 3 | 5 | **SIMPLIFY** | Progressive disclosure, room templates. |
| Land expansion | 3 | 4 | 2 | 3 | 3 | 2 | 1 | 3 | **SIMPLIFY** | One place, unlocks by milestone. |
| Exterior Studio | 3 | 3 | 3 | 4 | 3 | 3 | 4 | 2 | **MERGE** | Into Build → Outside. |
| Upgrades page | 1 | 2 | 2 | 2 | 1 | 1 | 1 | 1 | **REMOVE** | Duplicate. |
| Shop | 4 | 4 | 3 | 3 | 2 | 3 | 4 | 4 | **MERGE** | Into Build as "Catalogue". |
| Storage / Inventory | 2 | 3 | 2 | 3 | 1 | 1 | 1 | 2 | **MERGE** | Show "owned" counts in the palette. |
| Avatar editor | 3 | 3 | 3 | 4 | 3 | 3 | 4 | 3 | **SIMPLIFY** | Out of onboarding (offer presets), merge with companions. |
| Companions | 5 | 4 | 4 | 5 | 2 | 3 | 4 | 5 | **IMPROVE** | Add real reactions. |
| Focus activities (9) | 3 | 3 | 4 | 4 | 4 | 4 | 3 | 2 | **SIMPLIFY** | 3 at launch. |
| Sound mixer | 4 | 4 | 4 | 3 | 2 | 2 | 3 | 4 | **KEEP** | Expected in category [K]. |
| Planner (7 tabs) | 3 | 3 | 2 | 3 | 4 | 4 | 2 | 3 | **SIMPLIFY** | Tasks + Today, linked to Focus. |
| Progress / Stats | 4 | 4 | 3 | 3 | 3 | 3 | 3 | 4 | **MERGE** | With Badges into Journal. Fix 0-min/1-session mismatch. |
| Achievements | 3 | 3 | 4 | 4 | 2 | 2 | 1 | 3 | **IMPROVE** | Earned for real effort only. Fewer, better. |
| Notifications page | 2 | 2 | 3 | 3 | 2 | 2 | 1 | 2 | **SIMPLIFY** | A bell dropdown is enough. |
| Town (static view) | 3 | 3 | 2 | 4 | 3 | 3 | 2 | 2 | **POSTPONE** | Beautiful but unclear purpose. |
| Live Town multiplayer | 2 | 2 | 2 | 4 | 5 | 5 | 2 | 1 | **POSTPONE** | Highest risk, lowest value at small scale. |
| Study rooms (simple, friends) | 4 | 4 | 3 | 4 | 4 | 4 | 4 | 4 | **SIMPLIFY** | One room type, ≤4 people. |
| Café 18 seats + lighting | 3 | 3 | 3 | 5 | 5 | 5 | 4 | 1 | **POSTPONE** | Showcase for later. |
| Friends + invites | 4 | 4 | 4 | 3 | 3 | 3 | 1 | 4 | **KEEP** | Foundation of honest social. |
| Direct messages | 2 | 2 | 4 | 3 | 4 | 5 | 1 | 1 | **POSTPONE** | Moderation cost with minors. |
| Discussions (11 corners) | 2 | 2 | 3 | 3 | 4 | 5 | 1 | 1 | **REMOVE** (for launch) | Needs scale. |
| Clubs + events | 2 | 2 | 2 | 3 | 4 | 5 | 2 | 1 | **REMOVE** (for launch) | Needs scale. |
| House showcases | 3 | 3 | 4 | 4 | 3 | 4 | 2 | 2 | **SIMPLIFY** | Share-a-picture only. |
| Gifting points/items | 2 | 2 | 3 | 3 | 4 | 4 | 1 | 1 | **REMOVE** | Abuse surface, pressure. |
| Moderation, report, block | 3 | 3 | 4 | 3 | 3 | 3 | 1 | 5* | **KEEP** | *Required if any social ships. |
| Plus billing (Paddle) | — | 2 | 4 | 4 | 4 | 3 | 5 | 2 | **POSTPONE** switch-on | Built well. Validate the core first. |
| Plus content (8 kinds) | 3 | 2 | 3 | 4 | 3 | 4 | 5 | 2 | **SIMPLIFY** | 2–3 kinds. |
| Study Wrapped / cards | 2 | 2 | 4 | 4 | 2 | 2 | 2 | 1 | **POSTPONE** | Marketing later. |
| Onboarding goals | 1 | 1 | 4 | 4 | 1 | 1 | 1 | 1 | **REMOVE** | Unused. [O] |
| Landing page | 4 | 5 | 4 | 4 | 4 | 3 | 3 | 5 | **IMPROVE** | Calm the palette, align with the in-app art. |
| First-build guide | — | 5 | — | — | 2 | 1 | — | 5 | **ADD** | Closes the loop on day one. |
| Next-unlock card | — | 5 | — | — | 1 | 1 | — | 5 | **ADD** | Legible progression. |
| Companion reactions | — | 5 | — | — | 3 | 2 | 3 | 4 | **ADD** | Retention without guilt. |
| Accessibility pass | — | 4 | — | — | 2 | 2 | — | 5 | **ADD** | Observed contrast issue. |

## 14. Recommended product structure

**Navigation: four places, one consistent shell everywhere** (floating pill on world pages and on regular pages alike, always labelled):

1. **Home**: your land and house. Tap the house to **Build** (catalogue inside). Tap your character for **Me & companion**.
2. **Focus**: timer, "working on…", sounds, activity. Today's tasks sit in a side drawer.
3. **Friends**: friends, invite link, "study together" room. (Phase 3: showcases.)
4. **Journal**: minutes, house history, badges, settings link.

Profile/settings sits behind the avatar. Plus sits behind a small mark and in settings, never in primary nav.

**Onboarding (4 steps, ~45 seconds):** name → pick a buddy (avatar = randomised preset, editable later) → age group → "Start your first 10-minute session" (or "look around first"). The land reveal happens *after* the first session, with a ghost room to fill. That's where the reward lands.

**MVP / launch feature list:** focus timer + sounds + 3 activities · Study Points (one currency) · Home with Build (floors, walls, doors, windows, roof, furniture, garden), unlocks by milestone · 5 companions with reactions · basic avatar · tasks linked to focus · Journal (progress + badges) · friends + invite + small synced study room · report/block/age protections · accessibility · data export/deletion · landing + pricing (Plus visible as "coming", or switched on once the core has been validated).

**After launch:** Plus collections, premium places, larger rooms, Town (static first, live later), showcases gallery, café, DMs between friends, timelapse, events.

## 15. Prioritised action plan

| # | Phase | Recommendation | Priority | Impact | Effort |
|---|---|---|---|---|---|
| 1 | **1 · Remove confusion** | Unify the app shell: one nav component on every page, labels always visible | P0 | High | M |
| 2 | 1 | Rename: one word for social ("Friends"), one for home ("Home"). Drop "Town Commons", "Storage", "Badges vs Achievements" variants | P0 | High | S |
| 3 | 1 | Hide Town, Clubs, Discussions, Messages, Gifting, Upgrades, Exterior page, Showcases tab behind a feature flag | P0 | High | S–M |
| 4 | 1 | Fix sub-10-minute sessions: no "Well done", no achievement, not counted as a focus day; one completion dialog only | P0 | High | S |
| 5 | 1 | Cut onboarding to 4 steps; remove the unused goals step; no Plus locks in onboarding | P0 | High | S |
| 6 | 1 | Fix the reveal subtitle contrast; move the avatar step's Next button above the fold (or remove the step) | P0 | Med | S |
| 7 | 1 | Single purchase path: buy inside Build; Shop becomes the Build catalogue; Storage is shown as counts | P1 | High | M |
| 8 | 1 | Hide XP and house score from the UI; express unlocks as "after N hours studied" | P1 | Med | M |
| 9 | **2 · Perfect the core** | First-build guided moment + room templates | P0 | High | M |
| 10 | 2 | Persistent "next unlock" card on Home | P0 | High | S |
| 11 | 2 | Progressive disclosure in Build (storeys, stairs, land growth appear when relevant) | P1 | High | M |
| 12 | 2 | Companion reactions (return, long session, rest day) | P1 | High | M |
| 13 | 2 | "What are you working on?" + Planner trimmed to Tasks/Today | P1 | Med | S–M |
| 14 | 2 | Art direction decision: one style for world + furniture + characters (recommend the ink-outline plush style) | P0 decision, P1 execution | High | L |
| 15 | 2 | Calm the visual system: one background per page, fewer containers, display type for moments only | P1 | Med | M |
| 16 | 2 | Accessibility pass (contrast, keyboard, reduced motion, screen-reader timer) | P0 | Med | M |
| 17 | 2 | Performance: drop recharts, lazy-load worlds, shorten the loader on repeat visits | P2 | Med | S–M |
| 18 | **3 · Social & premium** | Run the live Supabase authorisation tests + two-account room test (already listed in KNOWN_LIMITATIONS) | P0 before social ships | High | M |
| 19 | 3 | Friends + invite link + simple ≤4-person synced room | P1 | High | M |
| 20 | 3 | Plus: 2–3 content kinds, a 7-day trial after the 5th real session, full history free | P1 | Med | M |
| 21 | 3 | Opt-in house picture sharing | P2 | Med | S |
| 22 | **4 · Future** | Town as a static neighbourhood → live presence once there are active friends | P3 | ? | L |
| 23 | 4 | Café / premium places / large rooms / DMs / clubs / events, *if* users ask for them | P3 | ? | L |
| 24 | 4 | House timelapse, seasonal collections | P3 | Med | M |

---

## 16. Final report

**The 10 biggest problems**
1. The app is ~10 products. The core loop is buried under Town, clubs, gifting, studio, wardrobe and planner tabs.
2. A new user lands on an empty lawn with no guided first build.
3. Rewards and celebrations fire for 0-minute sessions; achievements feel cheap. [O]
4. Three art directions (plush ink / low-poly world / rendered furniture). The landing promises a different world from the app. [O]
5. Navigation chrome changes shape between pages. [O]
6. Too many numbers: Points, XP, Level, house score, land tier. [O]
7. Four ways to buy the same item (Shop, Build, Exterior, Upgrades) plus Storage. [O]
8. Social features assume a crowd that doesn't exist yet; empty spaces will read as "dead". [A]
9. The live backend, realtime rooms and live town have never run against a real project. [O]
10. Onboarding is 8 steps with an unused step and early paywall locks. [O]

**Remove:** onboarding goals step; gifting; clubs/events; discussion corners; live multiplayer Town; Upgrades page; separate Exterior page; house score; visible XP.
**Simplify:** onboarding, Build (progressive), Planner, Plus content kinds, focus activities, study rooms, notifications, celebration logic.
**Combine:** Together + Community → Friends; Shop + Storage + Upgrades + Exterior → Build; Progress + Badges → Journal; Avatar + Companions → Me & companion; Planner ↔ Focus.
**Improve:** focus completion, achievements, companions, landing palette, accessibility, visual consistency.
**Add:** first-build guide, next-unlock card, companion reactions, "working on" field, accessibility pass, one post-onboarding Plus trial.
**Biggest sources of confusion:** My Land vs Town; Together/Community/Commons naming; where to buy things; what the numbers mean; rewards that don't match effort.
**Strongest features:** the focus timer and reward preview; the build-from-scratch idea and its rule engine; plush companions; the honest, kind copy voice; the fair, non-pay-to-win Plus design; safety and age protections.
**Weakest features:** gifting, clubs, discussion corners, live town (for now), Upgrades page, house score, onboarding goals.
**Navigation:** Home · Focus · Friends · Journal (+ avatar menu for profile, settings, Plus).
**Plans:** see §8.
**Launch list:** see §14.
**Roadmap:** see §15.

### Decisions I need from you before any changes
1. **Scope cut.** Hide Town, clubs, discussions, messages and gifting behind a flag for launch? (Nothing deleted.)
2. **Art direction.** Commit to the ink-outline plush style for the world and furniture too?
3. **Plus timing.** Switch Plus on at launch, or after the core is validated?
4. **Account testing.** May I create a test account on the local/staging Supabase project to audit sign-up, rooms and friends end to end?

---

## Phase 1 status (13 Dec 2026)

Done:
- **Short sessions:** a focus session under 10 minutes now shows a quiet "Stopped early" screen. No "Well done", no +0 chips, no achievement, no round, and it no longer counts as a session or a focus day. The completion dialog no longer appears a second time after you leave Focus. The server rule is in migration `0024` (not applied yet).
- **Launch switches** (`src/game/features.ts`): Town, discussions, clubs, messages, gifting and showcases are hidden and their routes redirect. Nothing is deleted.
- **Navigation:** primary places are My Land · Focus · Friends. Shop, Planner, Progress and Badges are on the quiet shelf; Storage lives inside Shop. The floating world bar now shows the same labels as the sidebar. The top bar matches the world bar (no XP number or theme toggle; the theme stays in Settings).
- **Naming:** "Together" / "Town Commons" is now **Friends** everywhere, including plan copy.
- **Onboarding:** 8 screens down to 5 (welcome, name, buddy, age, your land). The unused goals step is gone, and so are Plus locks during onboarding. The avatar starts as a random free look; timer lengths use defaults. The reveal subtitle is readable.
- **Plan copy** no longer promises Town, community, clubs, messages or gifts.

Not done yet (needs a decision or is larger than Phase 1):
- **Upgrades and Exterior Studio stay** because they are the only places to buy storey permits and house paint. Merging them into Build is Phase 2 work.
- **XP and levels became hours studied (14 Dec 2026).** New pieces, permits and bigger plots now unlock at *hours of focus* (2 h, 5 h, 10 h, 15 h, 30 h, 40 h, 60 h, 120 h) instead of XP levels. Only counted focus sessions (10+ minutes, solo or in a study room) add time; tasks, breaks, goals and achievements give Study Points only. The HUD ring shows whole hours and fills toward the next unlock; reward screens show "+25 min" instead of "+N XP"; shop and build locks read "2 h studied". The house score and its "Dream Home" badge are gone (18 badges now). Existing guests get their time rebuilt once from their counted sessions. Server: migration `0025_hours_unlocks.sql` (not applied yet) keeps the minutes in the old `coin_wallets.xp` column so every existing check still works; renaming that column is a later cleanup.
- **Full Shop-into-Build merge:** Shop is out of the main nav, but it is still its own page.
