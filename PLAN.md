# System: A Personalized Fitness Tracker (Build Plan)

A gamified workout planner and tracker. Users plan a weekly split, see the muscles they're targeting on an anatomy map, log sessions, earn XP and levels, and share or vote on training splits.

---

## 1. Tech stack

| Area | Choice | Notes |
|---|---|---|
| App | **Expo (React Native) + TypeScript** | One codebase for Android and iOS |
| Navigation | **expo-router** | File-based routes, `(auth)` and `(tabs)` groups |
| Backend | **Firebase**: Auth + Firestore on the free **Spark** plan | No Cloud Functions (needs Blaze). Rules and client transactions replace them, see section 7 |
| Google sign-in | `@react-native-google-signin/google-signin` + Firebase credential | Needs an **Expo dev build**, not Expo Go |
| State | **zustand** | Auth/session, theme, active workout |
| Forms | **react-hook-form + zod** | Same zod schemas reused for Firestore writes |
| Toasts | `react-native-toast-message` | "Login successful" etc. |
| Anatomy | `react-native-body-highlighter` (male/female, front/back) | Check the license and current version first; fall back to custom SVGs if needed |
| Charts | `victory-native` or `react-native-gifted-charts` | Home weekly stats |
| Notifications | `expo-notifications` | Local workout reminders first; push later |
| Dates | `date-fns` | Age from birthday, week ranges |
| Tests | Jest + React Native Testing Library; Firebase Emulator for rules | |

Secrets go in `.env` (`EXPO_PUBLIC_FIREBASE_*`, Google client IDs). Commit `.env.example` only.

---

## 2. Folder structure

The app lives in `system-app/`. Routes sit in `src/app/` (the Expo SDK 58 template default), not a root `app/`.

```
src/app/
  _layout.tsx               # providers, theme, toast, auth gate
  (auth)/login.tsx
  (auth)/register.tsx
  (auth)/profile-setup.tsx  # after first Google sign-in
  (tabs)/_layout.tsx        # Home, Workouts, Splits, Settings
  (tabs)/index.tsx          # Home
  (tabs)/workouts/index.tsx
  (tabs)/workouts/[day].tsx
  (tabs)/workouts/session.tsx   # active workout logging
  (tabs)/splits/index.tsx
  (tabs)/splits/[id].tsx
  (tabs)/splits/new.tsx
  (tabs)/settings.tsx
  privacy.tsx
src/
  components/   # ui primitives, AnatomyMap, StatCard, XPBar...
  features/     # auth, plan, sessions, splits, gamification, settings
  lib/          # firebase.ts, schemas.ts, dates.ts, muscles.ts
  store/        # zustand stores
  theme/        # tokens, light/dark palettes
firestore.rules   # at the system-app/ root
```

---

## 3. Data model (Firestore)

```
users/{uid}
  username, email, sex: "male"|"female", birthday: Timestamp,
  profileComplete: bool, createdAt,
  xp, level, streak: { current, best, lastWorkoutDate },
  settings: { theme: "system"|"light"|"dark", notifications: bool, reminderTime }

usernames/{usernameLower}          -> { uid }        # uniqueness; written only by a Function
userEmails/{uid}                   -> private, never client-readable

users/{uid}/plan/{dayOfWeek}       # "mon".."sun"
  title: "Arms", restDay: bool,
  exercises: [{ id, name, sets, reps, targetWeight?, primaryMuscles[], secondaryMuscles[], order }]

users/{uid}/planBackups/{id}       # snapshot saved before a preset replaces the plan
users/{uid}/sessions/{id}
  startedAt, endedAt, dayOfWeek,
  exercises: [{ exerciseId, name, sets: [{ reps, weight, done }] }],
  totalVolume, xpEarned

splits/{id}
  name, description, isPreset, authorUid?, authorUsername?,
  days: { mon: { title, exercises[] }, ... },
  upvotes, downvotes, score, reportCount, hidden: bool, createdAt
splits/{id}/votes/{uid}            -> { value: 1 | -1 }
splits/{id}/reports/{uid}          -> { reason, createdAt }
```

**Muscle IDs:** one shared list in `src/lib/muscles.ts` (chest, front-delts, biceps, triceps, forearms, abs, obliques, quads, hamstrings, glutes, calves, lats, traps, lower-back, etc.), mapped to the anatomy library's slugs.

**Colors:** orange = primary muscles for the selected day; light blue = secondary. The weekly view shades muscles by how many times they're trained that week.

---

## 4. Milestones

Each milestone ends with a working app, passing lint/tests, and **one commit pushed to `main`** (see CLAUDE.md for the commit rules).

### M0: Project setup ✅
- `create-expo-app` (TypeScript, expo-router), ESLint + Prettier, path aliases (`@/`)
- Firebase project, `src/lib/firebase.ts`, `.env.example`
- Theme tokens (light/dark), base UI primitives (Button, Input, Card, Screen)
- EAS dev build profile (needed for Google sign-in)
- README with setup steps
- **Commit:** `chore: scaffold Expo app with Firebase, theming and tooling`

### M1: Authentication ✅
- **Register:** email, username, password, sex, birthday (age is calculated, not entered). Min age 13. Username unique, 3–20 chars, `[a-z0-9_]`
- **Login:** username **or** email + password. A username is turned into an email by a callable Cloud Function so emails are never public
- **Google sign-in** → if `profileComplete` is false, go to **Profile setup** (username, sex, birthday)
- Forgot password (Firebase reset email)
- Toast **"Login successful"** on success; friendly error toasts otherwise
- Auth gate in root layout: signed out → `(auth)`, incomplete profile → setup, otherwise → `(tabs)`
- Firestore rules: users can read/write only their own doc; `usernames` is Function-write only
- **Commit:** `feat(auth): email/username login, registration, Google sign-in and profile setup`

### M2: Workouts tab (weekly plan + anatomy) ✅
- Anatomy map uses the user's sex; front/back toggle
- Week strip Mon–Sun; selecting a day highlights its muscles (orange/light blue)
- "This week" view: all targeted muscles, shaded by frequency, and untrained muscles called out
- Per-day **create/edit/delete**: day title (e.g. "Arms"), rest-day toggle, exercises with sets/reps/target weight and target muscles; drag to reorder
- Starter exercise library (~60 exercises with muscle tags) to pick from, plus custom exercises
- **Commit:** `feat(workouts): weekly plan CRUD with sex-specific anatomy highlighting`

### M3: Workout logging ✅
- "Start today's workout" from the plan → session screen
- Log reps/weight per set, tick sets as done, rest timer, add/skip exercises
- Finish → summary (duration, volume, sets) saved to `sessions`
- Session history list and detail
- Resume an in-progress session if the app closes (persist in zustand + AsyncStorage)
- **Commit:** `feat(sessions): live workout logging, summaries and history`

### M4: Home dashboard ✅
- Greeting with level and XP bar
- Weekly stat cards: workouts done / planned, total volume, sets, time trained, streak
- Weekly volume chart; muscle-coverage mini map
- "Today" card: today's plan with a Start button, or rest day
- Empty states for new users
- **Commit:** `feat(home): dashboard with weekly stats and today's plan`

### M5: Splits ✅
- Built-in presets (seeded): Arnold, PPL, Upper/Lower, Bro Split, Full Body 3x, PHUL
- Split detail: description, day-by-day exercises, **Apply split** → confirm dialog → back up current plan → replace plan; **Restore previous plan** option
- Create, edit and delete your own custom split (publish to community or keep private)
- Community list: sort by Top / New; **upvote and downvote** (one vote per user, toggleable); a Cloud Function keeps counts in sync
- Report button; auto-hide at N reports; basic profanity filter on names and descriptions
- **Commit:** `feat(splits): preset and community splits with apply, voting and reporting`

### M6: Settings ✅
- Profile edit (username, sex, birthday), change password, delete account (and its data)
- Theme: System / Light / Dark (saved to profile and device)
- Notifications toggle + reminder time (local daily reminder on planned days)
- Privacy Policy and Terms screens
- Logout (clears stores, toast)
- **Commit:** `feat(settings): profile, theme, notifications, privacy and logout`

### M7: Gamification ("System" layer) ✅
- XP rules (server-checked in a Function on session finish):
  - +10 XP per completed set, +50 per finished session, +25 for hitting all planned exercises
  - Streak bonus: +10% per consecutive planned day, max +50%
  - Level curve: `xpForLevel(n) = 100 * n^1.5`
- Stats derived from training: STR (volume), END (sets/time), CON (streak/consistency)
- Daily quest from today's plan; weekly quests (e.g. "Train every muscle group once")
- Achievements/badges; level-up "System notification" modal
- Original visual style. Don't copy art, names or UI from existing anime or games
- **Commit:** `feat(gamification): XP, levels, stats, quests and achievements`

### M8: Polish and release prep ✅
- Accessibility pass (contrast, touch targets, screen-reader labels)
- Offline support (Firestore persistence), loading skeletons, error boundaries
- App icon, splash screen, store screenshots
- Privacy policy hosted online (required by the stores)
- EAS build for Android (internal testing) and iOS (TestFlight)
- **Commit:** `chore: polish, accessibility and release configuration`

### M9: Share your workout (priority 1) ✅
A shareable "workout card" after every workout, in the spirit of the share cards fitness apps make: a photo (or a plain background) with the workout's numbers on top, ready to post. It needs its own look that fits System (Pip, the lime accent, the existing type). Copy no art, layout, name or logo from any other app.

**What the user sees**
- The "Workout complete" screen (and any entry in History) gets a **Share** button. It opens `workouts/share?id=...`.
- The share screen shows a live preview of the card and these controls:
  - **Background:** take a photo, pick one from the gallery, or use a plain System background (dark, light or lime).
  - **Layout:** three templates: *Summary* (big stats), *Minimal* (one headline number and the title), *Muscles* (the trained muscles on the body diagram). Each has a "sticker only" mode that exports a transparent PNG with no photo, for placing on top of the user's own picture.
  - **Shape:** 9:16 (stories), 4:5 (feed) and 1:1.
  - **What to show:** toggles for duration, volume, sets, XP and level, streak, and username. All on by default except username.
- Buttons: **Share** (the system share sheet, so it works with Instagram, Messenger, WhatsApp, Facebook and the rest), **Save to photos**.

**What goes on the card** (all from the saved `Session` and the profile, nothing new to store)
- Title and date, duration, total volume, sets, exercises, XP earned, level, streak days, the muscles trained, the username (optional) and a small "System" mark with Pip.
- A new personal record would be a nice extra, but records are not tracked yet. Out of scope for M9.

**Build**
1. Packages (use `npx expo install`, new native code, so the next dev build is a rebuild): `react-native-view-shot` (render the card to PNG), `expo-sharing` (share sheet), `expo-media-library` (save to photos), `expo-image-picker` (camera and gallery). `react-native-svg` is already in.
2. `src/features/share/`:
   - `cardData.ts`: pure function `buildCardData(session, profile, options)` -> the numbers and formatted strings. Unit tested.
   - `templates/` (`SummaryCard`, `MinimalCard`, `MusclesCard`): fixed-size views drawn at the export size (for example 1080 x 1920) and scaled down for the preview, so the preview and the exported file match. Colors from theme tokens, but the card has its own fixed palette per background so it looks the same in light and dark mode.
   - `useCardExport.ts`: captures the card with `view-shot`, then shares or saves it. Handles permission denied, cancelled share and capture failure with a toast.
   - `backgroundPhoto.ts`: camera or gallery pick, with just-in-time permission requests and a clear message when denied.
3. `src/app/(tabs)/workouts/share.tsx` (route) and a Share button in `history/[id].tsx`.
4. Photo background: darken it with a gradient scrim behind the text so the numbers stay readable on any picture.

**Decisions and limits**
- Everything runs on the device. The photo and the card are never uploaded to Firestore or anywhere else, so there is no new privacy surface. The exported PNG is a new image, so the photo's location data is not carried over.
- Works offline and for guests. A workout that is still waiting to sync can be shared (XP shows as "pending" until it syncs).
- Sharing straight into Instagram Stories needs a Facebook app ID and an extra native step. Not in M9: the system share sheet covers it. Revisit if wanted.
- Web: the share screen shows the preview and offers **Download PNG** (view-shot works on web); camera capture falls back to a file picker.
- Accessibility: the preview has a text summary label, buttons have labels, and the controls work with a screen reader.

**Built (differences from the plan above):**
- Extra packages: `expo-linear-gradient` (the scrim over a photo) and `html2canvas-pro` (view-shot needs it on web). `app.json` has the `expo-image-picker` (camera text, no microphone) and `expo-media-library` (save-only text) plugins. **A new dev build is needed** for the camera, gallery and save buttons.
- The card is drawn at a 360-wide design size and scaled with the preview width (`features/share/ShareCard.tsx`), then captured at 1080 px wide (1920, 1350 or 1080 tall). A photo background exports as a JPEG, everything else as a PNG.
- Numbers show a big value plus a small unit ("3,140 kg", "4 days", "1h 02m"); the size is estimated from the text because "shrink to fit" does not exist on web.
- The Muscles layout draws the front and the back body side by side, sized to the shape.
- Last choices (layout, shape, color, sticker, what to show) are remembered on the device (`system.share.v1`). The photo is never remembered. The username is off by default.
- Share is on the "Workout complete" screen and on every workout in History. On web the button downloads the picture.
- **Crop photo:** after a picture is picked, a "Crop photo" button turns the card into a canvas: drag the photo to move it and pinch it to zoom in or out. Two buttons stay: "Fit whole photo" (shows all of it, letterboxed) and "Fill the card" (the default), then "Done". There are no zoom buttons; on the web the mouse wheel zooms, since a mouse cannot pinch. The preview is exactly what gets exported. The math is in `features/share/photoFrame.ts` (a view is zoom plus an offset as a part of the card, so it survives changing the shape and cannot leave a gap), gestures in `usePhotoGestures.ts` (React Native's own `PanResponder`, no extra package). This replaces the system crop screen, which is square-only on iOS.
- **Minimal is the default layout.** The stored choices (`system.share.v1`) moved to version 2, so choices saved before it start on Minimal once.
- Checked in Chrome only (dark and light, all layouts and shapes, photo from a file, real 1080 x 1920 download). Camera, the share sheet and Save to photos have not been run on a phone yet.

**Tests:** `buildCardData` (formatting, hidden fields, zero-XP and waiting-to-sync cases), the export hook with mocked `view-shot`/`expo-sharing`/`expo-media-library` (success, denied permission, cancel, failure), screen tests for the controls (template, shape, toggles, background choice), and a light and dark pass in Chrome.
**Commit:** `feat(share): shareable workout cards with a photo background`

### M10: Pip pet, coins, care guide and anti-cheat (priority 2; the art has arrived) ✅
Extra gamification on top of M7. The art is in `system-app/assets/system/pet/` (typed lookup in `index.ts`): Pip at four stages (`baby`, `child`, `teen`, `adult`), each with four moods (`neutral`, `happy`, `hungry`, `sad`) as 512 x 512 transparent sprites aligned at the feet; six items (`pear`, `blueberries`, `oats`, `ball`, `brush`, `towel`, 256 x 256); and the `coin`. Pip starts as a **baby**. Shipping the anti-cheat in the same milestone is deliberate: coins make cheating worth more.

**Your own Pip**
- Each user has one Pip with a custom **name** (same length and character rules as usernames, profanity and uniqueness not needed because it is not public).
- Pip has a growth stage (egg or baby, then child, teen, adult, driven by lifetime workouts or level) and two needs: **hunger** and **happiness**. Both drop over real time and are worked out from timestamps when the app opens (`fedAt`, `playedAt`), with no background process. A neglected Pip looks sad and does not die or lose anything the user earned.
- Feeding and caring cost **coins**. A fed, happy Pip gives a small bonus (for example +5% coins), never XP, so caring for Pip cannot be farmed into levels.
- Data: `users/{uid}/pet/main` with `{ name, stage, hungerAt, happyAt, fedCount, createdAt }`, plus `coins` on `users/{uid}`. Guests keep the same data in `useGuestStore`, and `connect.ts` carries it over like the rest.

**Items** (the six icons; the numbers are a first guess, tuned in `features/pet/items.ts`)
- **Food** fills hunger: pear (small, cheap), blueberries (medium), oat bowl (large, the most coins per point is the best deal for a very hungry Pip).
- **Play and care** raise happiness: the play ball (play), the shell brush and the gym towel (grooming). Each one has a short cool-down, so spamming one item gives nothing.
- Every item shows its price, what it does and how long Pip stays full or happy, before and after buying it.

**Coins**
- Earned: level-ups (more coins at higher levels), each daily quest and each weekly quest.
- Quests become claimable: today they only show progress (`gamification/quests.ts`). Add a claim record `users/{uid}/claims/{period}` (`day:2026-12-16`, `week:2026-W51:<questId>`). A claim can be created once, which rules enforce by "create only, never update".
- Spent: permanent Wardrobe accessories (face, neck and head; level-gated, 40–250 coins, free to equip) plus food and care items (a small catalogue in `features/pet/items.ts`; prices are tuned in one file).
- Rules: `coins` may rise only together with a matching claim or level-up in the same batch, may not fall below zero, and may fall only together with a purchase record. Same approach as the `xpEarned` cap.

**Anti-cheat (no Cloud Functions, so enforced by rules plus client checks)**
- **One rewarded workout per day.** The first finished workout of a calendar day earns XP and coins. Later workouts that day are still **saved** (real training should never be lost, and history and volume stay right) but earn 0 XP and 0 coins, and the finish screen says so. Blocking a second workout outright would lose real data, so this is the recommended reading of "they can't work out again". Say if you want a hard block instead.
- Day boundary: from the server time, not the phone clock. The profile write must carry `lastRewardDay`, and rules require it to equal the day of `request.time`, reject it if it is not later than the stored value, and require `endedAt` within a few minutes of `request.time`. Moving the phone clock back or forward then does nothing for signed-in users.
- **Plausibility gates for XP and coins:**
  - Each set records `doneAt`. Sets ticked less than a few seconds after the previous one do not earn XP. A workout shorter than a minimum (for example 5 minutes) earns no bonus XP.
  - A per-day cap on sets that can earn XP (for example 40), enforced in the XP formula and in rules (the cap on `xpEarned` per workout already exists).
  - Quest claims need the underlying workout data to be there (the claim checks `getAfter` on the session or the week's totals).
- Imported guest workouts (`imported: true`) keep today's rules: XP is carried over once, no coins.
- Guests: the phone clock is the only clock, so a guest can cheat their own local numbers. That is accepted: nothing is shared, and on **Connect** the account's own limits (one rewarded day, caps) apply to what gets uploaded.
- Rules tests for each of these in `tests/rules/` (run with the emulator).

**Growth stages:** baby at the start, child from level 5, teen from level 10, adult from level 20. Pip grows when you train (level), never by spending, so neither feeding nor buying can rush it. A short "Pip grew up" moment plays when a stage changes.

**Pip is animated.** The art is one still picture per mood, so the motion is made in code with `react-native-reanimated` (already installed), with no extra frames needed. All of it lives in one `PetSprite` component (`features/pet/PetSprite.tsx`), pivoting at Pip's feet:
- **Idle:** a slow breathing squash-and-stretch and a tiny sway, different speed per mood.
- **Happy:** a bounce (hop with a small squash on landing). **Hungry:** a worried wobble and a pulsing outline on the food tray. **Sad:** a slow droop, lower and smaller, no bounce.
- **Mood changes** cross-fade between the two pictures, so Pip never snaps.
- **Feeding:** the item floats up to Pip's mouth and shrinks, Pip switches to happy and hops. **Playing:** the ball bounces around Pip. **Grooming:** the brush or towel sweeps across Pip with a few sparkles. **Coins:** the coin icon spins (a flip on its width) and a "+N" floats up when coins are earned.
- **Growing up:** a quick flash and a pop in size when the stage changes.
- Respects "reduce motion": with it on, Pip stays still and changes mood with a plain fade. It also pauses when the screen is not showing, so it costs no battery.
- Limit: Pip's arms and legs do not move on their own, because there are no separate frames. If Astra later makes frame sets (for example a 4-frame wave or eat), `PetSprite` can play them with no other change.

**Care guide ("How to look after Pip")** so nobody has to guess what anything is for:
- **First visit:** a short walkthrough of five cards (swipe or Next, with Skip), shown once. It starts with naming Pip, then:
  1. *Meet Pip.* Pip is your training buddy. It grows as you level up and never gets sick or dies.
  2. *How Pip feels.* The four moods side by side (happy, neutral, hungry, sad) with what each means, and the two bars (hunger and happiness) that drive them.
  3. *Coins.* What the coin is for, and the three ways to earn it: level up, finish the daily quest, finish the weekly quest. Coins are only for Pip, never for XP.
  4. *The shop.* The three kinds of item (food, play, grooming), what each one raises, what it costs, and that items have a cool-down.
  5. *Growing up.* The four stages and the level each one needs, and one sentence that spending coins never speeds it up.
- **Always there:** a **?** button on the Pip screen reopens the same guide as a scrollable sheet, and tapping the coin balance opens the "Coins" card.
- **Item detail:** tapping an item (before buying) opens a small card with its picture, price, what it does, and the cool-down. A button the user cannot use says why ("Not hungry right now", "Need 10 more coins").
- **Hints at the right moment, each shown once:** an empty coin balance points to the quests ("Finish today's quest to earn coins"); a hungry Pip points at the food; the first time a quest can be claimed it says "Tap Claim to collect your coins"; the first stage change explains what happened.
- Whether the guide was seen is kept with the pet data (`guideSeen`, plus the hints already shown), so it is not repeated on a new phone after signing in, and guests keep it locally.
- Copy is short and plain, in the same voice as the rest of the app, and every card has screen-reader text. The images are decorative where the text already says it.

**Screens:** a Pip screen opened from a card on Home (the tab bar already has five tabs): Pip on a plain scene, the two bars, the coin balance, the item tray, a **?** button; a name-your-Pip step after onboarding; claim buttons on the quest cards. Light and dark mode, with accessible labels for Pip's mood.
**Tests:** pure logic (hunger and happiness decay, stages, item effects and cool-downs, coin amounts, price checks, one-reward-per-day, `doneAt` gates), the guide (shown once, reopened from the ? button, each hint once), the animation mapping (which motion per mood, reduce-motion turns it off), screen tests, and the rules tests. Animation is also checked by eye in Chrome.
**Built (and where it differs from the plan above):**
- **Data:** Pip and the coins live on the user document (`pet`, `coins`, `lastRewardDay`, `lastClaimId`), not in a `pet/main` document, so one write changes both and the rules can compare them. Quest rewards are create-only `users/{uid}/claims/{id}` documents (`daily-yyyymmdd`, `weekly-yyyymmdd-<quest>`, the Monday for the week). Guests keep the same in `useGuestStore` (`claims`, `coins`, `pet`).
- **Pip:** `features/pet/` (`items`, `pet`, `coins`, `api`, `PetSprite`, `CoinPop`, `CareGuide`, `ItemSheet`, `RenameSheet`, `PipCard`, `QuestClaim`). Fullness falls 100 per 72 h and happiness 100 per 96 h. Happy at 60 or more on both, hungry under 35 fullness, sad under 30 happiness (sad wins). Stage by level: baby, child 5, teen 10, adult 20. Pip hatches with a name and 50 coins on a **name-your-Pip step** (`name-pip.tsx`, guarded in the root layout, so existing users and guests get it once too). Items: pear 10 coins (+20 fullness), blueberries 14 (+30), oat bowl 20 (+50), ball 10 (+25 happiness, 4 h wait), brush and towel 6 (+15, 2 h wait). Food is refused at 90 fullness or more, play and grooming at 90 happiness or more, so no coins are wasted. The Pip screen (`(tabs)/pip.tsx`, a hidden tab opened from the Home card) shows Pip, the two bars, the balance, a hint banner, the shop and a rename button.
- **Coins:** welcome gift 50, `min(10 + 2 * level, 100)` for each level gained, 15 for a daily quest and 25 for a weekly one, +10% while Pip is happy, no claim above 30. A Claim button sits on each quest (Home card and Progress). A daily claim needs a rewarded workout that day.
- **Anti-cheat:** a workout earns XP and coins only when its day (the phone's date, from when it was finished) is later than `lastRewardDay`. A later one the same day is saved with 0 XP, no coins, and leaves the profile, totals and streak alone (`Reward.patch` is null, the finish screen says so). XP counts at most 40 sets, and no more than one per 10 seconds of the workout plus two minutes (`xpSets`). That replaced the planned per-set `doneAt` gate, so the session schema did not change. The rules check the same limits against the server clock: the reward day must be later than the stored one and no later than tomorrow (time zones), it moves only with a saved workout, `xpEarned` uses the set cap and the workout duration, coins rise only with a level-up (up to 100 a level), a claim whose id and amount match, the welcome gift, or the one-time guest import, and fall only by exactly an item's price. Pip can change for free only in name, `guideSeen` and `hints`.
- **Guest to account:** Pip, coins and the reward day move over once (`coinsImportedAt`; at most 1,000 coins, the account's own Pip wins when merging). Quest claims are not moved, so a quest could be collected once more right after connecting. Accepted.
- **Care guide:** five cards on the first visit (Pip, moods, coins, shop, growing up), reopened from the **?** button (the coin balance opens the Coins card), item detail cards, and one-time hints (hungry, sad, out of coins, coins to spend). The plan's hint for the first claimable quest and the "Pip grew up" explanation were not built (the stage change plays the flash and pop instead).
- **Animation:** `PetSprite` with `react-native-reanimated`, pivoting at the feet: breathing, happy bounce, hungry wobble, sad droop, cross-fade between moods, food drop and chomp, ball bounce and hop, brush or towel sweep, a flipping coin with a floating amount, and a flash and pop when Pip grows up. It stops when the app is in the background or the screen is not in front. With reduce motion on, nothing moves and changes are plain fades (Reanimated skips animations on its own in that mode, so the fades opt out). The jest config now uses Reanimated's resolver so it runs under test.
- **Verified:** the data logic, the screens and the API (cloud with mocked Firestore, and guest) in jest, and the Pip screen, name step, guide, shop, feeding and Home card by eye in Chrome in dark and light. **Not verified:** the rules tests (written in `tests/rules/`, never run: they need the emulator), anything on a phone, real Firebase writes, and the Home and Workouts web console warnings about `accessible` and responder props, which were there before this milestone. **Deploy the rules:** `npx firebase deploy --only firestore:rules --project studio-5220663258-4db13`.
**Commit:** `feat(pet): custom Pip, coins, quest claims and anti-cheat`

### M11: Live workout notification (priority 3)
A notification for the workout in progress, so the user can work out without reopening the app: it shows the current exercise and set, has a **Complete set** action that moves on to the next exercise, and the rest timer shows as its own countdown notification.

- **Research first (a short spike before any code).** `expo-notifications` can post notifications with action buttons, but it cannot keep an updating, ongoing notification alive while the app is in the background. Likely routes:
  - **Android:** a foreground-service notification (ongoing, with actions and a native countdown, so no JS needs to tick). Needs a library or a small config plugin. Check which one is maintained for SDK 58 before choosing.
  - **iOS:** notifications cannot be updated freely in the background. The real equivalent is a **Live Activity** (lock screen and Dynamic Island), which needs a native widget extension. Check what Expo currently offers.
  - The spike ends with a written decision here and a go or no-go per platform. Fetch the current docs first (see `AGENTS.md`); do not rely on memory.
- **Spike result (decision):**
  - **Android: go.** Library: `react-native-notify-kit`, the maintained fork of Notifee (Notifee itself was archived in April 2026). Its README says it was verified on RN 0.88 and Expo 58, and it has a config plugin. `expo-notifications` cannot update a notification in place, show a native countdown or keep one ongoing for a workout, so it stays for the daily reminders only. Both libraries are vendor claims read from their READMEs: the real proof is the device test.
  - **No foreground service.** An ongoing notification stays on screen without one, the countdown is drawn by the system (chronometer) and a button press wakes a short background task. That avoids the `health` service type (it needs a runtime health permission) and the Play Console foreground-service declaration with a demo video. Trade-off to check on the device: some phone makers kill background tasks, so a button press may then only open the app.
  - **iOS: no-go for now.** A Live Activity needs either `expo-widgets` (first-party, but its maturity and whether a Live Activity button can run code are unverified) or hand-written Swift through `@bacons/apple-targets`, and a paid Apple Developer account to test on a device. `expo-live-activity` is deprecated and archived, so it is not an option. The Settings switch is hidden on iOS and web. Revisit when there is an iPhone to test on.
  - **Built:** `liveNotification/model.ts` (next set, what each notification says, same `toggleSetDone` as the screen), `controller.ts` (keeps the notifications in step with the workout, tested with a fake driver), `notifyKitDriver.ts` (the Android driver), `live.ts` (runs a button press, also from a background task), `registerBackground.ts` plus a custom entry `index.ts` (`main` in package.json now points to it, and it imports `expo-router/entry`), the saved switch (`store/liveNotification.ts`) and the Settings switch (hidden unless the native driver is available). `app.json` has the config plugin (with a generated small icon) and blocks `SCHEDULE_EXACT_ALARM` (the end-of-rest buzz uses an inexact alarm). Unit tests, `tsc`, lint, a local `expo prebuild` and the web and Android bundle exports all pass. **Not tried on a device yet.**
  - **Device test checklist (Android, new dev build):** start a workout and allow notifications; the ongoing notification shows the exercise, the set and a running clock; **Complete set** with the app closed ticks the set and starts the rest countdown; the countdown dismisses itself and the phone buzzes at zero; **Skip rest** works; finishing or discarding the workout removes everything; the Settings switch turns it off and on; the small icon looks right; swipe-away is not possible while it is ongoing; a phone maker that kills background tasks only opens the app instead. After the build, check the merged manifest for unexpected permissions (the library declares `FOREGROUND_SERVICE`, `INTERNET`, `RECEIVE_BOOT_COMPLETED` and more) and list them in M12's Data safety review.
- **Design once the route is chosen:**
  - The live session already lives in `useSessionStore` (persisted), so actions taken from the notification just call the same functions the screen uses (`toggleSetDone`, `setCompleted`) and then refresh the notification.
  - Completing an exercise from the notification loads the next to-do exercise (the same order as the screen) and restarts the rest, which already starts a fresh rest when an exercise is completed.
  - The rest timer is a separate countdown notification that dismisses itself and buzzes when the rest ends.
  - Everything goes away when the workout is finished or discarded.
  - The notification must obey the same anti-cheat rules (M10): an action from the notification is the same as ticking the set in the app, with `doneAt` recorded.
- New permission and a toggle in Settings (default on, with the permission asked when the first workout starts, not at launch). Android needs the notification and foreground-service permissions declared through `app.json`.
- Needs a new dev build; Expo Go and web are unsupported (the feature is hidden there).
**Commit:** `feat(sessions): live workout notification with set and rest actions`

### M12: Google Play readiness (before the first upload)
Audited against the Google Play checks in `mjmirza/app-store-compliance` (a third-party checklist: its 2026 and 2027 dates are not verified, so re-check them on Google's own pages). Nothing here is a code blocker for the store policy itself, but these gaps would get the first submission rejected or questioned.

**Code and config (fix first):**
- [ ] **Web account-deletion URL.** Play's Data safety form wants a public page where users can ask for their account and data to be deleted, on top of the in-app route. Add a `/delete-account` page to the hosted legal site (`scripts/legal-site.js`), with the in-app steps and a contact address. Link it from the privacy policy and declare it in Play Console.
- [ ] **Drop the unused photo permissions.** `expo-media-library` adds `READ_MEDIA_IMAGES` (from `granularPermissions: ["photo"]`) and always adds `READ_MEDIA_VISUAL_USER_SELECTED`. The app only saves cards with write-only access, so set `granularPermissions: []` and block both in `app.json`. Otherwise Play asks for a photo-permission declaration for permissions the app never uses.
- [ ] **Bring the privacy policy and the Data safety list in line with what is stored.** Add Pip, coins, quests and outfit data, the birthday and sex (Data safety: "Other info"), published splits (user-generated content) and votes and reports (in-app activity), and say that guest data stays on the device. `RELEASE.md` lists only email, name, fitness data and user IDs.
- [ ] **Let users block a split author.** Today there are reports, auto-hide, a profanity filter and terms, but no way to hide everything from one author. Play's user-generated-content policy expects reporting of users as well as content, and Apple requires blocking.
- [ ] **Decide the policy contact email** (`LEGAL_CONTACT_EMAIL`), build the legal site and deploy hosting so the privacy URL is live.
- [ ] Minor: set `android.allowBackup` to false (the Firebase session is kept in AsyncStorage); `WRITE_EXTERNAL_STORAGE` is blocked, so saving a card may fail on Android 7 to 9 (minSdk 24).

**Play Console (only the account owner can do these):**
- [ ] Account type and the 12 testers for 14 days closed test (new personal accounts). The checklist also claims health apps need an organization account: confirm on Google's page.
- [ ] Health apps declaration, content rating questionnaire (answer the user-content questions honestly, do not assume "Everyone"), target audience 13+ (keep the listing from looking aimed at children: Pip is cute), Data safety form, app access notes (Guest mode works as a demo).
- [ ] Store listing: screenshots, 1024x500 feature graphic, short and full description that claim nothing the app cannot do.
- [ ] Developer verification and package registration; the EU trader declaration if distributing in the EEA or UK.
- [ ] `npx eas-cli@latest init` (no `projectId` yet), first build and a 16 KB page-size check on the AAB.

**Watch later (from the checklist, not verified):** the portrait lock versus the foldable and large-screen quality bar planned for April 2027 (plus three foldable screenshots), the R8 shrinking threshold planned for February 2027, and M11's foreground service, which needs a declared service type in the manifest plus a Console declaration with a demo video.
**Commit:** `docs(plan): add M12, Google Play readiness`

---

## 5. Privacy and compliance
- The Philippines **Data Privacy Act (RA 10173)** applies: collect only what's needed, get consent at registration, and allow data export and deletion
- Minimum age 13; birthday is used only for age checks and stats
- Health and fitness data stays private by default; only splits the user publishes are public
- Firestore rules deny by default; test them with the emulator

## 6. Open decisions
- ~~Final anatomy asset (library vs custom SVG)~~ Decided in M2: `react-native-body-highlighter` 3.2 (MIT, maintained, male and female front/back). It has no separate lats or delt-head regions, so lats and upper back share `upper-back`, and the three delt heads share `deltoids` (see `src/lib/muscles.ts`)
- Whether usernames can be changed (and how often)
- Monetization later (cosmetic themes, advanced stats), not in the MVP

## 7. Spark plan decisions (no Cloud Functions)

Decided at project start. This section overrides the Cloud Functions wording in M1, M5 and M7 below. The Firebase project stays on the free Spark plan, so nothing runs server-side.
- **Username uniqueness (M1):** a Firestore transaction creates `usernames/{name}`; rules allow it only if the doc does not exist and its `uid` is the caller's.
- **Username login (M1):** `usernames/{name}` also stores the email and is readable with `get` only (no `list`). Trade-off: anyone who guesses a username can read that account's email. `userEmails/` is dropped.
- **Votes and reports (M5):** the client writes the vote/report doc and updates `upvotes`/`downvotes`/`score`/`reportCount` in one transaction. Rules verify the counts against the vote change with `getAfter()`.
- **XP (M7):** computed on the client. Rules cap how much XP and level can change per write. Cheating only affects the user's own profile.
- **Account deletion (M6):** client-side batch delete of the user's documents.
- **Offline (M8):** the Firestore JS SDK has no persistent cache on React Native (IndexedDB is unavailable), so offline support there means the in-memory cache plus queued local state, not full persistence.
- **Profile document (M1):** `users/{uid}` is created only when the profile is complete (register, or profile setup after Google), always with `profileComplete: true`. A signed-in user with no document is sent to profile setup. It also stores `consentAcceptedAt`. `streak.lastWorkoutDate` is a `yyyy-MM-dd` string (or null), not a Timestamp.
- **Password reset (M1):** the reset screen is `(auth)/forgot-password` and always shows the same confirmation, whether or not the email has an account.
- **Weekly plan (M2):** weights are in kg. A training day needs a title and at least one exercise; a rest day has none. Rules validate each day's shape, and the shared zod schema validates every exercise (rules cannot loop over a list). The weekly view counts a muscle once per day it is a primary or secondary target. Drag-to-reorder uses `react-native-reorderable-list` (the older `react-native-draggable-flatlist` predates Reanimated 4), with move-up/down screen-reader actions as the non-drag alternative. Custom exercises live inside the plan day; a reusable personal exercise library is not built yet.
- **Workout logging (M3):** the workout in progress lives in zustand persisted to AsyncStorage (key `system.activeSession.v1`), stamped with the user's uid so another account never sees it; elapsed time is wall-clock from `startedAt`, so a workout left open keeps counting. Ticking a set starts a 90 s rest timer (+/-15 s, skip). Finishing saves `users/{uid}/sessions/{id}` with the workout's own id (a retry cannot duplicate it) and a server `endedAt`; skipped exercises and exercises with no ticked set are left out, unticked sets inside a kept exercise are stored with `done: false`. If the save does not answer within 10 s the workout stays on the device and the user can retry (full offline queueing is M8). Saved sessions are immutable (rules allow create and delete, never update) and `xpEarned` must be 0 until M7 adds capped awards: M7 has to relax that rule. History streams the latest 60 sessions. Index routes are linked as `/workouts` and `/workouts/history` (see `src/lib/routes.ts`): the `/index` forms that the typed-routes file lists do not navigate.
- **Home dashboard (M4):** the week runs Monday to Sunday in the device time zone, like the plan. Stats come from the latest 60 saved sessions (the history subscription), so a streak longer than that history is cut off. Streak = consecutive training days: rest days and days the plan leaves empty do not break it, skipping a planned training day does, today never breaks it, and with no training days planned every day counts. XP/level use `xpToAdvance(n) = round(100 * n^1.5)` as the cost of going from level n to n+1 (`features/gamification/levels.ts`); until M7 awards XP everyone shows level 1, and M7 must keep the stored `level` in step with `levelProgress(xp)`. The volume chart is seven plain Views rather than `victory-native`/`react-native-gifted-charts` (avoids a native dependency for seven bars). The muscle mini map counts primary and secondary muscles once per day trained, from sessions rather than the plan. The Workouts tab and Home share `useStartWorkout`.
- **Splits (M5):** built-in presets (PPL, Arnold, Upper/Lower, Bro, Full Body 3x, PHUL) ship in the app (`features/splits/presets.ts`, ids `preset-*`, built from the exercise library); they are not Firestore docs, so they have no votes or reports. Community and personal splits live in `splits/{id}` with `visibility` (`public`/`private`) and a moderation `hidden` flag instead of `isPreset`; `days` holds only the planned days. Rules: public and not-hidden splits are readable by any signed-in user, the author always reads their own; the author edits only name, description, visibility and days; counters, `hidden`, `reportCount` and authorship cannot be edited by the author; `authorUsername` must equal the author's profile username. **Votes** are `splits/{id}/votes/{uid}` = `{value: 1|-1}`, readable only by the voter; a vote doc can only change in the same write that moves the split's `score`, and the split rule checks the counter delta equals the vote delta, so neither can drift alone (no double voting) and authors cannot vote on their own split. The app looks up a user's votes with one read per listed split, remembered in `store/votes.ts`. **Reports** are write-once `splits/{id}/reports/{uid}` (reason, optional details, server time), unreadable except by the reporter; the transaction adds one to `reportCount` and the rules require `hidden` to become true at 5 (`REPORT_HIDE_THRESHOLD`), so a split auto-hides without a server. The name/description profanity filter (`lib/profanity.ts`) is client-side only: rules cannot run it, so it is a speed bump and reports are the real moderation. **Applying a split** replaces all seven plan days in one batch and first saves the current plan to `users/{uid}/planBackups/{id}` (skipped when the plan is empty; the newest 5 are kept). **Restore previous plan** puts the newest backup back and uses it up. Community lists load the 30 best (Top) or newest (New) with `getDocs` on screen focus, not live listeners, and need the two composite indexes in `firestore.indexes.json`: deploy them with `npx firebase deploy --only firestore:rules,firestore:indexes --project <id>`. Until then the Community tab shows a "database setup" message; presets, Mine and everything else work. There is no "load more" beyond the first 30.
- **Settings (M6):** Settings is now a stack (`(tabs)/settings/`: index, profile, password). **Profile edit** changes username, sex and birthday; a new username is claimed and the old one released in one transaction, then the author name on the user's own splits is refreshed (rules let a renamed author set `authorUsername` to their current username, nothing else). **Change password** re-authenticates with the current password first and is hidden for Google-only accounts. **Delete account** re-authenticates (password, or Google again), then removes sessions, plan backups, the plan, optionally the user's published splits (default on), the username claim and `users/{uid}`, and finally the Auth account. It runs on the device because there are no Cloud Functions; every step only deletes what is left, so retrying after a failure is safe, and an `deletingAccount` flag stops the auth gate sending the user to profile setup when the profile vanishes mid-way. Votes and reports the user made on other people's splits stay as anonymous leftovers (the votes/reports docs hold only a value or reason; rules do not let anyone else read them). **Theme** is saved on the device (`system.theme.v1`) so the app opens correctly, and to `users/{uid}.settings.theme`; the profile value is applied on login (`useThemeSync`). **Reminders** use `expo-notifications` local notifications, loaded lazily so web, tests and dev builds made before it was added keep working (the native module needs a new dev build: `npx expo run:android` or an EAS development build; it does nothing on web). Turning them on asks for permission; one weekly notification is scheduled per planned training day at the chosen time and rescheduled whenever the plan or time changes (`useReminderSync`); it cannot skip a day already trained. The time is picked with step buttons (±15 min, ±1 h) so it behaves the same on every platform. Firestore rules now also validate `settings` (theme, notifications, `HH:mm` reminder time). **Logout** cancels reminders and clears the in-memory stores but keeps an unfinished workout, which is stored per user on the device. The Terms of Service text is a draft like the Privacy Policy; both need a real review before release (M8).
- **Gamification (M7):** XP is worked out on the device when a workout is finished (`features/gamification/{xp,award}.ts`) and written in one batch with the workout: the session document (with `xpEarned`) and the profile update (`xp`, `level`, `streak`, lifetime `totals`, `achievements`, `lastSessionId`). The rules tie them together: `xp` may only rise by exactly the `xpEarned` of a session that did not exist before and exists after the batch, named by `lastSessionId`, so XP cannot be raised without a workout and a workout cannot be reused. `xpEarned` is capped at `floor((sets*10+75)*3/2)` (every bonus at the full +50% streak bonus), `level` is stored as `levelProgress(xp).level` and the rules only check `level <= 1 + xp/100`, and the profile shapes (streak, totals, badges) are validated. A retry after a save that went through but was not acknowledged gets `permission-denied` (saved workouts cannot be rewritten); the client then reads the workout and counts it as saved. The streak bonus uses the consecutive training days before today (`streak.current - 1`, +10% each, max +50%), so a first workout gets none; the +25 plan bonus needs every exercise that came from the plan done in full, and exercises added during the workout do not count against it. Lifetime `totals` and badges are stored on the profile and count from M7 onward: earlier workouts are not backfilled, because history only streams the latest 60. Stats: STR = floor(sqrt(volume/25)), END = floor(sqrt(sets*2 + minutes/5)), CON = floor(2*best streak + 3*sqrt(workouts)). Quests (one daily from today's plan, weekly: every muscle group, every planned workout, 40 sets) only show progress and give no XP. There are 16 badges (counts, volume, streaks, levels, a full plan, an early start). The finished-workout popup shows the XP breakdown and badges, then a level-up step; the new Progress tab shows level, STR/END/CON, quests and badges, and Home has a quests card. **The rules changed, so redeploy them:** `npx firebase deploy --only firestore:rules --project studio-5220663258-4db13`.
- **Polish and release (M8):** *Accessibility:* a new `borderStrong` token (3:1 or better on every surface) outlines inputs, checkboxes, segmented controls, set rows and neutral chips; light-mode success and warning were darkened so they pass 4.5:1 on the tinted surfaces too; every small target is now at least 44 pt (`compactTouchTarget`: chips, sheet close, vote arrows, move buttons, set remove). `tokens.test.ts` checks all of this for both palettes. *Resilience:* Expo Router error boundaries at the root and in the tabs show a retry screen instead of a blank one; `Skeleton`/`LoadingCard`/`LoadingList` replace the "Loading..." texts (announced to screen readers as one progress element, still when reduced motion is on); an offline bar (`@react-native-community/netinfo`, shown by `Screen`) appears when the connection drops. Offline stays limited as noted above: no persistent Firestore cache on React Native, so a workout that cannot be saved stays on the device and is retried by hand. *Assets:* an original "S" mark (`assets/brand/mark.svg`) rendered to the icon, adaptive icon (foreground, background, monochrome), splash, favicon and notification icon; unused Expo template assets removed; `expo-notifications` plugin added; unneeded Android permissions blocked; iOS export-compliance flag set. *Legal:* the Privacy Policy and Terms now live in `src/content/legal.json` (updated to cover XP/progress data, reminders, third parties and age) and feed both the in-app screens and the hosted pages built by `npm run build:legal` (needs `LEGAL_CONTACT_EMAIL`, output in git-ignored `site/`, deployed with Firebase Hosting on the free plan). `RELEASE.md` lists the EAS, Google sign-in SHA-1, build and store steps. **Not done here, needs your accounts:** running the EAS builds, deploying the hosted policy, `eas init`, store listings and screenshots, and a legal review of the draft text. Not verified: the visual result of the M8 changes in a browser (the web server was not running at the end of the session).
- **Visual redesign (design/HANDOFF.md):** new evergreen/lime palette and type scale from `design/tokens.json` (`featurePanel` for the lime panels, `eyebrow` text variant, tabular figures everywhere, 16/20 dp gutters, tab-bar-aware bottom padding via `useTabBarStore`). New floating five-tab capsule (`FloatingTabBar`: selected state exposed to assistive tech, opaque with reduce-transparency, hides with the keyboard), Pip mascot (`Pip`, `AuthHero`) on Home, Workouts, rest timer, reward and history summaries, Progress and the auth screens, achievement glyphs (`AchievementGlyph`), grouped Settings (`SettingsGroup`), `ScreenHeader`, an Edit button on each plan-day exercise row (target weight, sets, reps) in place of move buttons. App icon, adaptive/monochrome icon, splash, favicon and notification icon now come from `assets/system/`; the M8 S mark and its PNGs were removed. Checked in a browser at 390x780 and 320x640 in both themes (Home, Workouts, session with rest timer, Progress, Settings, Splits, Login, Register). Not verified: native devices (tab bar shadow, reduce-transparency, keyboard collapse), the reward modal and Splits detail visually, and the redesign against the live Firebase project.
- **Unsynced workouts are never lost:** finishing a workout now writes it to a persisted outbox (`features/sync/outbox.ts`, AsyncStorage) before anything touches the network, and it only leaves the device after Firestore has confirmed it. `syncPendingWorkouts` writes the queue oldest first, one pass at a time, working out each workout's XP, level and streak from the profile as it is at that moment (the rules tie the XP rise to the saved workout, so a reward computed offline could be stale) and applying the result locally so the next one builds on it. A failure keeps the workout and backs off (15 s doubling to 15 min); connection failures stop the pass. `useWorkoutSync` (mounted in the tabs layout) shows queued workouts in history ("waiting to sync"), syncs at launch, on reconnect, on foreground and on a timer, and closes an in-progress workout that was already queued when the app was killed. Settings shows a Sync group with a manual "Sync now" while anything waits. Logging out keeps the queue (per user); deleting the account clears it; deleting a queued workout removes it from the queue. The rules now accept a past `endedAt` (not before `startedAt`, not in the future, within 90 days) so a late sync keeps the real duration; fresh saves still use the server time. Not covered: plan, split, profile and settings edits are still online-only (a failed save leaves the editor open). Deploy `firestore.rules` before releasing.
- **Long workouts:** the live workout lists three exercises per page (`Pagination`, which now keeps the Previous/Next controls where they are on screen instead of jumping to the top, `useScrollKeeper` in `Screen.tsx`). The Workouts tab lists a day's exercises in a fixed-height box (360 dp) that scrolls on its own and loads 8 at a time near its end (`useInfiniteList` on the box's own `useScrollKeeper` API; the page keeps its length). The day editor (`workouts/[day]`, `splits/edit-day`) keeps its exercises in a box of at most 440 dp (a `NestedReorderableList` inside a `ScrollViewContainer`, drag still works) that shows 5 first and loads 5 more at its end; a newly added exercise is always shown. **Back navigation:** every screen a tab opens (and privacy/terms) has a dedicated header `BackButton` (`components/nav/BackButton.tsx`, `backOptions(fallback)` in the layouts). `useGoBack(fallback)` goes back within the stack and otherwise `replace`s the fallback, so saving no longer lands on Home when the page was opened directly (`router.canGoBack()` is true there because the tab bar can go back to Home, so the stack index is checked instead). Each exercise has a "Complete exercise" button (enabled once a set is ticked); a completed exercise leaves the list and appears under "Completed" with Reopen, and its done sets still count. "Complete workout" (was the pinned "Finish workout") now sits under the exercises. Delete account moved to Settings > Edit profile with a password step and a second "Delete my account forever" confirmation.
- **Profile pictures:** six avatars from `assets/system/avatars` (`features/avatars`). Sign-up (email and Google profile setup) asks for one; Edit profile changes it; it shows on Home and Settings. With no file bucket only the chosen id is kept, in `useAvatarStore` (AsyncStorage, per uid, plus a `pending` pick that `useClaimPendingAvatar` hands to the new account). It is not in Firestore, so a new device starts on the default until the user picks again; deleting the account forgets it.
- **Toasts and image cache:** toasts are drawn by `components/AppToast.tsx` (theme surface, colored accent bar and badge per type, width from the screen gutters up to 480 dp, below the safe-area inset, tap to dismiss, assertive live region for errors). Every bundled picture (`assets/system` subfolders and top-level webp, found with `require.context` in `lib/imageAssets.ts`) is decoded once at launch by `preloadImages`, the splash waits for it (at most 2.5 s) and the `<Image>`s use `cachePolicy="memory-disk"`. Verified on web only; not yet on a device.
- **Badges:** Progress has two sections (SegmentedControl): Progress (level, stats, quests and "Badges to earn", which no longer lists earned badges) and Achievements (earned badges, newest first, with an empty state). Both lists are `InfiniteBox`es (`components/ui/InfiniteBox.tsx`: a box of at most 380 dp that scrolls on its own and loads 6 more near its end) instead of `Pagination`; the Workouts tab day list uses the same component.
- **Icon buttons:** `IconButton` (`components/ui/IconButton.tsx`, stroke icons drawn with react-native-svg, 44 dp target, spoken label required). The Workouts screen's History action and the header Back button are icons now (Back is a chevron; its label is still "Back" for screen readers).
- **Web auto dark mode:** Chrome/Edge "Auto Dark Mode for Web Contents" re-colored the lime selected states (segmented controls, selected day, bars) to a dull dark green. `system-app/public/index.html` (the SPA template, since `web.output` is `single`) now declares `color-scheme: light dark`, so the browser leaves the app's own palettes alone. Reproduced with Chrome's `WebContentsForceDark` and verified fixed. Native is unaffected.
- **Guest mode (offline first, stage A):** the login screen has "Continue as guest". A guest has no Firebase account: `useGuestStore` (`store/guest.ts`, AsyncStorage key `system.guest.v1`, no expiry, only "Erase guest data" removes it) holds the profile (username, sex, birthday, XP, level, streak, totals, badges, settings), the weekly plan, finished workouts and plan backups. The guest is the fixed uid `guest-local` (`features/guest/guestUser.ts`; `GUEST_USER` stands in for the Firebase user). `useAuthSession` waits for the guest store to load, then uses the Firebase user if there is one, else the guest when active, so a guest reopens straight into the app. The `features/*/api.ts` functions (profile/plan/sessions subscriptions, `savePlanDay`, `deletePlanDay`, `saveSession`, `deleteSession`, `updateSettings`, `updateProfile`, `deleteAccountData`, `applyWeekToPlan`, `restoreLatestBackup`, `fetchLatestBackup`) hand over to `features/guest/localApi.ts` when the uid is the guest's, after the same zod validation, so screens are unchanged. Workouts still go through the outbox and `syncPendingWorkouts`; for the guest the "save" is local, instant and idempotent (the same workout never counts XP twice) and being offline never holds it back (the offline notice and Sync group are hidden for guests). Profile setup has a guest variant (no username claim, "Back to log in"). Settings shows a "Saved on this phone only" card and hides Log out and Change password; Edit profile's danger zone is "Erase guest data" (one confirmation). Splits: presets, apply and restore work; Community and Mine show "Connect an account to use this" and fetch nothing. Jest now mocks AsyncStorage globally (`jest.setup.js`). Verified on web: guest sign-in, profile setup, a fresh page load returning straight to Home, Settings and Edit profile.
- **Guest mode, stage B (connect an account):** Settings > Connect an account (`(tabs)/settings/connect.tsx`) takes Google, a new email account (username prefilled from the guest) or a login to an existing account, then moves the guest's data to Firestore (`features/guest/connect.ts` orchestrates, `features/guest/api.ts` talks to Firestore). While it runs `guest.upgrading` keeps the app on the guest identity although a Firebase user is signed in; the phone's data is erased only after every upload succeeded, and any failure leaves it in place (and signs out an account that was only signed in for this). **New account:** the profile is created with 0 XP (the existing rule), then workouts are uploaded oldest first, one batch each (workout + the XP/level/totals it earns, the only way the rules let XP rise), then the plan, plan backups and the exact streak, badges and lifetime totals. **Account that already has data** (progress, a plan or workouts): a dialog shows both sides and offers Merge (keep the account's plan, fill its empty days, add the phone's workouts with their XP, merge streak and badges), Keep the account's data (the phone's is dropped) or Keep this phone's data (the account's workouts, plan, backups and profile are deleted and rebuilt from the phone; the account keeps its username, sex and birthday). Both destructive choices need a second confirmation. A username that someone else holds asks for another one. Re-running after a failure skips workouts that already arrived, so nothing counts twice. The workout in progress, queued workouts and the profile picture move to the account. A signed-in user whose guest data was left behind (a connect that was interrupted) gets an "Import guest data" card in Settings. **Rules changed, redeploy them:** a workout may now carry `imported: true` and then may be older than 90 days (guest history never expires), still no later than now and no earlier than its start; it gives no XP by itself and `xpEarned` keeps its cap. Rules tests for this are in `tests/rules` but were **not run** (they need the Firestore emulator): `npm run test:rules`. Known limits: XP from a guest workout the user deleted before connecting is not carried over (XP only moves with a saved workout); plan backups are carried only into a new or replaced account, not merged. Not verified: the real Google and Firestore round trip (needs a device or the live project), only the screens (web) and the flow logic (jest with mocked Firebase).
- **Birthday picker on web:** `DateField` used a typed `YYYY-MM-DD` box on web because the native picker has no web version. It now renders the browser's own date picker (`<input type="date">`, themed with `color-scheme`, limited to 1900 up to today). Android and iOS keep their native pickers. Checked in Chrome in light and dark.
- **Toast restyle:** toasts (`components/AppToast.tsx`) lost the outline and the colored edge bar. They are a rounded card (24 dp radius, a lighter surface in dark mode so it shows without a line, a larger soft shadow in light) with a round icon chip tinted with the tone's color (success, error, info) and the symbol in that color. Layout, widths and accessibility are unchanged. Checked in Chrome in light and dark.
- **Walkthrough after registering, and the web date picker:** after a profile is created (email register, Google profile setup, guest setup) the app opens `onboarding` (`src/app/onboarding.tsx`) before the tabs: the user's avatar and username, "What best describes you?" with Beginner and Experienced cards, then "Pick a starting split" with the presets that fit (`features/onboarding/experience.ts`: Beginner gets Full Body 3x and Upper / Lower; Experienced gets PPL, PHUL, Arnold and Bro) and "Start with this" applies one as the plan (the current plan is empty, so no backup); "Skip for now" and "I will build my own plan" skip it. **Beginner** splits are the same presets in a low-volume form (`beginnerPresetDays` in `features/splits/presets.ts`): at most 5 exercises a day, at most 3 sets, reps limited to 8 to 12 and light starting weights (20 kg barbell, 5 kg dumbbell, 15 kg machine, 10 kg cable, none for bodyweight). **Experienced** gets the preset as it is (normal sets and reps); no weights are guessed, they set them with the Edit button. `store/onboarding.ts` keeps `awaiting` (survives closing the app halfway) and the chosen level per account on the device (not in Firestore, like the picture); the guest's level moves to the account when it is connected; the Splits list shows the level's splits first with a "Recommended for you" tag. The root layout guards (tabs) with "not awaiting" and `onboarding` with "awaiting" and navigates explicitly, because the router otherwise landed on the Terms page after the guard changed. The birthday field on web is now a mobile-style month / day / year wheel picker in a sheet (`components/ui/WheelDatePicker.tsx`, replacing the browser input from the previous change); Android and iOS still use their native pickers. Checked in Chrome (light and dark): wheel picker, both walkthrough steps and applying a split. Not verified on a device.
- **Three beginner levels:** the walkthrough now has four cards: Beginner 1 ("Just starting"), Beginner 2 ("Getting the hang of it"), Beginner 3 ("A few months in") and Experienced. `ExperienceLevel` is `'beginner-1' | 'beginner-2' | 'beginner-3' | 'experienced'` (`features/onboarding/experience.ts`). Each beginner step has a `Tuning` applied by `tunedPresetDays` in `features/splits/presets.ts`: Beginner 1 is 4 exercises and 2 sets of 10 to 12 reps (barbell 20 kg, dumbbell 4, machine 10, cable 7.5); Beginner 2 is the former single "beginner" (5 exercises, up to 3 sets, 8 to 12 reps, 20/5/15/10 kg); Beginner 3 is 6 exercises, up to 4 sets, 6 to 12 reps (40/10/30/20 kg). Experienced keeps the standard preset days. Recommended splits: Beginner 1 Full Body; Beginner 2 Full Body then Upper/Lower; Beginner 3 Upper/Lower, PHUL, Full Body; Experienced PPL, PHUL, Arnold, Bro. A stored legacy `'beginner'` level migrates to `'beginner-2'` (`parseExperienceLevel`, used by the persisted store's merge); unknown values are dropped. Checked in Chrome only (dark and light).
- **Rest timer follows the exercise buttons:** before, only ticking a set touched the rest timer, so skipping an exercise or tapping Complete exercise right after another left the old countdown running. Now `setSkipped` (skip and restore) ends any running rest, and `setCompleted` (`features/sessions/logic.ts`) replaces it: completing an exercise with at least one done set starts a fresh 90 s rest, and completing one with none, or reopening one, just clears the rest. Ticking a set already restarted the timer. Unit tests cover each case.
