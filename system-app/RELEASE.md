# Release checklist

Everything here needs your own accounts (Expo, Google Play, Apple, Firebase), so none of it is automated.
Run the steps in order. Commands run from `system-app/`.

## 1. Before any build

- [ ] `npx tsc --noEmit`, `npm run lint`, `npm test` and `npm run test:rules` all pass.
- [ ] Rules and indexes deployed: `npx firebase deploy --only firestore:rules,firestore:indexes --project <project-id>`.
- [ ] Have the **Privacy Policy** and **Terms of Service** (`src/content/legal.json`) reviewed. They are drafts. Update `updated` when the text changes.
- [ ] Decide the contact address for the policy. It is published on the hosted page.

## 2. Host the privacy policy (free, Firebase Hosting)

The stores need a public URL.

```bash
LEGAL_CONTACT_EMAIL=you@example.com npm run build:legal   # writes site/ (git-ignored)
npx firebase deploy --only hosting --project <project-id>
```

The privacy page is then at `https://<project-id>.web.app/privacy` (also the site root) and the terms at `/terms`.
Use the privacy URL in the Play Console and App Store Connect listings.

## 3. EAS setup (once)

```bash
npx eas-cli@latest login
npx eas-cli@latest init            # adds extra.eas.projectId to app.json
```

`.env` is git-ignored, so EAS builds do not see it. Add the same values as EAS environment variables
(every `EXPO_PUBLIC_*` name in `.env.example`) for the `preview` and `production` environments:

```bash
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_FIREBASE_API_KEY --value <value> --visibility plaintext
```

These values end up in the app bundle either way. The Firebase web config is not a secret; the security rules protect the data.

## 4. Google sign-in

- Android: `npx eas-cli@latest credentials` shows the build's **SHA-1**. Add it to the Android app in
  Firebase → Project settings, then download nothing new (the web client ID in `.env` is what the app uses).
- Play App Signing re-signs production builds: also add the **App signing key SHA-1** from Play Console → App integrity.
- iOS: set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.

## 5. Builds

```bash
npx eas-cli@latest build --profile development --platform android   # dev client (needed once: notifications + netinfo are native)
npx eas-cli@latest build --profile preview --platform android       # APK for testers
npx eas-cli@latest build --profile production --platform android    # AAB for Google Play
npx eas-cli@latest build --profile production --platform ios        # needs an Apple Developer account
```

`appVersionSource` is `remote`, and production builds auto-increment the build number.
Change `version` in `app.json` for user-visible releases.

## 6. Store listings

- Name: System. Package / bundle id: `com.rikuafk.system` (cannot change after the first upload).
- Category: Health & Fitness. Content rating: everyone (user-generated splits: answer the UGC questions honestly; reports and hiding exist).
- Data safety (Play) / privacy labels (Apple): email, name (Google sign-in), fitness data, user IDs. Linked to the user, used for app functionality, not shared, not used for tracking. Users can delete everything in Settings > Edit profile > Delete account (password, then a second confirmation).
- Screenshots: capture 4 to 6 phone screens (Home, Today's workout, a live workout, Splits, Progress, the level-up popup) from a build on a device or emulator, in dark mode. Play wants 2 to 8, 16:9 or 9:16, 320 to 3840 px.
- Icon and splash: the Pip assets in `assets/system/` (`app-icon.png`, `android-foreground.png`, `android-monochrome.png` for the adaptive and notification icons, `splash-mark.png`, `favicon.png`). Adaptive icon and splash background: `#DFEBC6`.

## 7. After release

- Staged rollout, then watch the Firebase console (Authentication, Firestore usage) against the Spark limits (50k reads and 20k writes per day).
- Moderation: reported splits are hidden automatically at the threshold; review them in the Firestore console.

## Known limits

- Offline: the Firestore JS SDK has no persistent cache on React Native. Stored locally: the workout in progress, the theme choice and the outbox of finished workouts that Firestore has not confirmed yet (`features/sync`). The outbox keeps a workout until the server has it and writes it by itself when there is a connection (at launch, when the connection returns, when the app is foregrounded, and on a timer with backoff). Everything else (plan, splits, profile, settings) needs a connection; the app shows an offline bar.
- Workouts synced late keep the time they really ended. This needs the current `firestore.rules` (the end time may be in the past, within 90 days): deploy the rules before shipping this version. Without them, only workouts older than two minutes at sync time are refused; they stay queued on the device and sync once the rules are deployed.
- XP is calculated on the device; the security rules cap it and tie each award to a saved workout, so cheating only affects your own profile.
