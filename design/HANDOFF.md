# System design handoff

Open [the interactive preview](preview.html) in a desktop or mobile browser. It works locally and uses sample data. Start with Home, choose Start workout, complete a set, then finish the workout to see the reward. The toolbar switches between dark and light and opens Login or the asset gallery.

## Direction

System is a training log with progression built in. Pip is a pocket-sized beetle with a weight-plate shell and barbell-shaped mandibles. Frame the character with deep evergreen, warm neutrals and an acid-lime accent. Keep the interface quiet during a workout. Use the brighter accent for the next action, selected states and earned XP. Use Pip’s portrait on the launcher, Ready on Today and Login, Rest beside the timer, and Celebrate after a successful save. Use Rest on recovery days. Place one pose per panel. Render the artwork as decorative when neighboring text already describes the state. Use live text, native controls, chart views and the existing anatomy renderer for the rest of the app.

## Plan review

- Use the routes and behavior already in `system-app/src` and the implementation notes in [PLAN.md](../PLAN.md) 7. Some earlier milestone text still mentions Cloud Functions, a four-tab layout and persistent Firestore caching. The implemented app uses client-side flows on Spark, includes Progress as the fifth tab, and handles offline work with the existing in-memory cache and local session state.
- Split editing uses `splits/edit.tsx` and `splits/edit-day.tsx`. Settings has a nested stack. The existing library supplies sex-specific front/back anatomy, with the region mappings in `src/lib/muscles.ts`.
- M8 shipped an S mark in `assets/brand/mark.svg`. Use the mascot exports below when implementing this new direction. M8 store screenshots should come from the finished app with seeded demo data.

## Tokens

Map these values onto the existing `Palette` contract in `src/theme/tokens.ts`. The token names in [tokens.json](tokens.json) match that file. Use the existing platform font with tabular figures for weight, reps, timers, XP and chart values. Use the display face at 32/38, title 24/30, heading 18/24, body 16/22, label 14/18 and caption 12/16. Reserve the heavy weight for screen titles and key numbers.

| Role | Dark | Light |
| --- | --- | --- |
| Background | #101713 | #F4F5EF |
| Surface | #18211A | #FFFFFF |
| Raised surface | #232E25 | #E9EDE3 |
| Decorative border | #354137 | #D2DACD |
| Interactive border | #768577 | #748171 |
| Text | #F2F5EB | #182319 |
| Secondary text | #AAB7AA | #4D5E50 |
| Primary | #D9F76D | #345518 |
| On primary | #17210D | #FFFFFF |
| Muscle primary | #FF9A3D | #FF8A1F |
| Muscle secondary | #7CC4FF | #8ECFFF |

Use 16 dp screen gutters at 320-359 dp and 20 dp at 360 dp and above. Use 24 dp between sections, 12 dp between related elements and 16 dp card padding. Use 20 dp radii on feature cards, 16 dp on standard cards and 12 dp on fields and buttons. Controls have 48 dp targets, secondary controls at least 44 dp. Use the same grid and spacing in both themes. Let metric tiles wrap or stack as type grows, and let segmented controls and timer controls reflow at narrow widths.

## Floating tab bar

Anchor a five-tab capsule 12 dp from each side and above the larger of 12 dp or the bottom safe-area inset. Give it 5 dp of inner padding and equal-width targets at least 48 dp high. Use a translucent themed surface, a fine rim and a soft shadow. Use an opaque surface when transparency is reduced or blur is unavailable. Keep icons and labels visible in both themes. Place the selected destination inside a softly tinted pill and expose its selected state to assistive technology.

Let content scroll behind the capsule. Add bottom content padding equal to the measured bar height plus the bottom inset and 18 dp so the last control can scroll fully clear. Keep fixed session actions above the capsule. Keep Workouts selected throughout the session, finish and summary screens. Omit the tab bar during authentication.

## Screens and interactions

| Surface | Design and implementation |
| --- | --- |
| Login and account setup | Center Pip in a shallow lime panel above the login title, with 120–170 dp of artwork height. Collapse the panel when the keyboard opens. Keep the title and form outside the image. Reuse the root auth gate, validation, reset response and native Google sign-in. Continue the same form layout on Register, Profile setup and Reset password. Use the portrait or a compact header for the form-heavy routes. |
| Home | Show the greeting and username, a compact XP card, then Today with the highest-priority action. Follow with the two-column weekly metrics, the seven-day volume chart, muscle coverage and quests. Keep weekly volume and coverage sourced from sessions. Route the setup state to Workouts. |
| Workouts | Use Day / This week, a Mon-Sun week strip, the existing anatomy renderer and a Front / Back control. Pair the map with text labels for muscles and a labeled frequency legend. In Day mode show the exercise prescription and Start / Edit actions. Keep the picker and editor in their established flows. Provide move up/down actions alongside drag reordering. |
| Active session | Pin the workout title and elapsed time, with sets and volume underneath. Use editable numeric kg and rep fields with a clear completion checkbox for each set. Keep the timer and Finish workout within reach above the bottom inset. Let the list scroll and keep the focused field visible while typing. On a save failure, keep the active workout available for retry. |
| Summary, rewards and history | Route to the saved summary with duration, volume and completed sets. Show the existing reward breakdown, newly earned achievements and then level-up when earned. History uses chronological rows with date, title, duration, sets and volume. |
| Splits | Keep Presets, Community and Mine. Use a consistent title, days-per-week metadata and concise description. Community adds the author and vote controls and keeps Top / New. Open the detail and show all planned days before Apply split. Use the existing replace confirmation, backup and restore flows. |
| Progress | Lead with level, XP within level and XP to next level. Show STR, END and CON with readable labels. Give daily and weekly quests explicit progress counts and render achievements with earned, in-progress or locked states from existing data. |
| Settings | Use grouped rows for Account, Appearance, Reminders, and Privacy and support. Keep System / Light / Dark visible. Show reminder time when enabled, keep Delete account in the destructive area and preserve reauthentication and confirmation. |

### State and accessibility checks

- Today supports a planned session, an in-progress session, a finished session, a rest day and an unplanned day. Pair status with action copy such as "Resume workout," "View workout" and "Plan your week." Show a first-run plan prompt once the plan and session data have loaded.
- Preserve the shared loading, error and offline patterns. Local-only set logging can continue while offline. Use "Workout saved" after the existing save path completes. For retryable save failures use "Your workout is still on this device. Try saving again."
- Use text and icons alongside color for selected tabs, muscle legends, completed sets, chart selection and quest progress. Provide a spoken summary for charts and diagrams. Announce set completion, rest end and save completion once per change. Keep the visible timer accessible on demand.
- Check both themes with VoiceOver and TalkBack, large type, reduced motion, and keyboard-open session input. Make disabled, selected and busy states identifiable from their accessible state. Keep modal focus inside the dialog and return it to the triggering control when dismissed.
- Preserve the planned/rest/empty distinctions, Mon-Sun local weeks, kg units, 90-second default rest and 15-second controls. Keep production XP and streak calculations in their existing feature modules.

## Assets and Expo wiring

Paths below are relative to `system-app`.

| Asset | File | Use |
| --- | --- | --- |
| App icon | `assets/system/app-icon.png` | Opaque 1024x1024. Point `expo.icon` and `expo.ios.icon` here. |
| Android adaptive foreground | `assets/system/android-foreground.png` | Transparent 1024x1024 with centered mark. Set `android.adaptiveIcon.foregroundImage` and use background color `#DFEBC6`. Remove the existing `backgroundImage` override so the color applies. |
| Android themed icon | `assets/system/android-monochrome.png` | White mark with transparent padding. Set `android.adaptiveIcon.monochromeImage`. |
| Splash mark | `assets/system/splash-mark.png` | Transparent PNG. Set `expo-splash-screen` image and use `#DFEBC6` as its background. Start with imageWidth 124 and inspect in native preview or release builds. |
| Web favicon | `assets/system/favicon.png` | Point `web.favicon` here. |
| Mascot stickers | `assets/system/mascot/{portrait,ready,rest,celebrate}.png` | Four tightly cropped transparent PNGs. Fit with contain and preserve the aspect ratio. |
| Tab icons | `assets/system/navigation/{home,workouts,splits,progress,settings}.png` | Tint with the tab color at 22–24 dp. Keep the text labels visible. |
| Achievement glyphs | `assets/system/achievement-icons.png` | Seven glyphs in a transparent 7x1 sprite. Use the individual PNG files in `assets/system/achievements/` for direct imports. Use accessible labels and theme tint. |

Achievement artwork mapping by ID family is `first-workout` and `workouts-*`  workouts, `sets-*`  sets, `volume-*`  volume, `streak-*`  streak, `level-*`  level, `full-plan`  plan and `early-bird`  sunrise. Use the existing achievement name and rule for each glyph.

The Android foreground uses a more compact mark than the store icon so the launcher has room to mask it. Reference the official SDK 58 config and test the splash on native preview or release builds. [Expo SDK 58 app config](https://docs.expo.dev/versions/v58.0.0/config/app/)  ·  [Expo icon and splash guide](https://docs.expo.dev/develop/user-interface/splash-screen-and-app-icon/)  ·  [Android adaptive icons](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive)

Suggested store capture sequence after integration is Home, training map, active set logging, Progress and Splits. Use a seeded account with sample stats and no personal identifiers. The preview is a design reference with sample data.

## Build order for Claude

1. Read this document, open `preview.html` and check the working tree before editing. Integrate the palette, typography, buttons, cards, form fields and tab icons through the existing theme and primitives.
2. Apply the hierarchy to Home and Workouts, then the active session and reward flow. Reuse feature hooks, route params, anatomy and forms. Implement Splits, Progress, Settings and authentication afterward.
3. Wire the platform assets, run `npm run typecheck`, `npm run lint` and `npm test` from `system-app`, then check the accessibility and device states above. Capture screenshots from the resulting app.

### Paste into Claude

> Implement the System visual design in `design/HANDOFF.md`, using `design/preview.html` for the layout and `design/tokens.json` for theme values. Use the production assets in `system-app/assets/system/`. Start from the current Expo SDK 58 routes and shared UI primitives. Keep existing Firebase, account, training, reward and offline behavior, and build on the current M8 release work. Verify the final layouts in both themes at small and standard phone widths.

## Artwork provenance

Pip was generated with the built-in OpenAI image tool as one four-pose character sheet. All launcher assets use the same portrait. The navigation and achievement glyphs are original geometric drawings. The preview uses the installed anatomy library’s geometry and includes its license in `design/anatomy/LICENSE`.

### Original mascot prompt

Production sprite sheet for a small independent mobile fitness app named System: one original lovable character, Pip the plate beetle. Square canvas perfectly divided into an invisible 2-by-2 grid of equal quadrants. Four standalone die-cut character stickers on genuine transparent background. Each sticker entirely confined to middle 75% of its own quadrant, broad clear gutter horizontally and vertically, transparent margins. TOP LEFT: app icon mascot portrait, beautifully drawn large front facing rounded stag beetle head and shoulders, two chunky upturned curved mandibles that resemble tiny barbells, glossy dark evergreen head, warm cream big oval eyes, charming friendly smile, acid chartreuse weight plate shell/shoulders with two concentric ridges. Strong, simple memorable silhouette, pointed little feet. TOP RIGHT: same exact beetle full body athlete standing alert with one arm raised ready to train. BOTTOM LEFT: same exact full body beetle sitting with little off-white sweat towel, calm closed eyes resting between sets. BOTTOM RIGHT: same beetle hopping in celebration arms up with three small orange spark shapes. Indie screenprinted sticker look, strong confident dark outlines, tactile two-tone shadows and subtle grain, expressive and professional character design, restrained warm cream, neon lime, dark evergreen and one tangerine accent. No words, no letters, no logo, no icons outside quadrants, no background panels, no shadows cast on backdrop. Consistent scale in quadrants, consistent features in all four poses. Clearly four separate drawable assets.

