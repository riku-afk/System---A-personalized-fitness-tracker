# System

A personalized, gamified fitness tracker built with Expo (React Native), TypeScript and Firebase.
The build plan is in [`../PLAN.md`](../PLAN.md).

## Prerequisites

- Node.js 20+ and npm
- Android Studio with an emulator (or a physical Android device)
- A Firebase project on the free **Spark** plan (Auth + Firestore; no Cloud Functions)
- An [Expo](https://expo.dev) account for EAS builds

## Setup

```bash
cd system-app
npm install
cp .env.example .env     # then fill in the values below
```

### Firebase

1. In the [Firebase console](https://console.firebase.google.com), create a project (or use yours).
2. Add a **Web app** and copy its config into `.env` (`EXPO_PUBLIC_FIREBASE_*`).
3. Enable **Authentication** → Email/Password and Google.
4. Create a **Firestore** database, then deploy the rules (re-deploy whenever `firestore.rules` changes):
   ```bash
   npx firebase login
   npx firebase deploy --only firestore:rules --project <your-project-id>
   ```
5. **Google sign-in:** set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to the *Web client* ID
   (Firebase console → Authentication → Sign-in method → Google → Web SDK configuration).
   For Android, add the build's **SHA-1** fingerprint to the Android app in Project settings
   (`eas credentials` shows the development build's SHA-1). iOS also needs
   `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.

`.env` is git-ignored. Only `.env.example` is committed.

### Development build

Google sign-in uses native code, so the app runs in an Expo **development build**, not Expo Go.

```bash
npm install -g eas-cli
eas login
eas build:configure                      # first time only; links the EAS project
eas build --profile development --platform android
```

Install the resulting APK on the emulator or device, then start Metro:

```bash
npm start
```

Until M1 adds Google sign-in, `npm run android` with a local Android SDK also works.

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the Metro dev server |
| `npm run android` / `ios` / `web` | Start and open on a platform |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (with Prettier rules) |
| `npm test` | Jest + React Native Testing Library |
| `npm run test:rules` | Firestore rules tests on the local emulator (needs Java 11+) |
| `npm run build:legal` | Build the hosted Privacy Policy and Terms into `site/` (needs `LEGAL_CONTACT_EMAIL`) |
| `npm run format` | Format the repo with Prettier |

## Releasing

See [`RELEASE.md`](RELEASE.md) for the checklist: hosting the privacy policy, EAS setup, Google sign-in SHA-1, builds and store listings.

## Testing the Firestore rules

`npm run test:rules` starts the Firestore emulator and runs `tests/rules`. It needs Java 11 or newer.
On Windows the emulator's Java process can outlive the run and keep port 8080 busy
("Could not start Firestore Emulator, port taken"). End the leftover `java` process and rerun.
`firebase-tools` is pinned to 13.x because 14+ requires JDK 25, and
`@firebase/rules-unit-testing` is overridden to accept Firebase 13 (see `overrides` in `package.json`).

## Project layout

```
src/
  app/          expo-router routes
  components/   ui primitives (Button, Input, Card, Screen, Text)
  features/     per-feature api.ts and logic (auth, plan, sessions, ...)
  lib/          env.ts, firebase.ts, schemas, dates, muscles
  store/        zustand stores
  theme/        design tokens and useTheme
```

Imports use the `@/` alias for `src/`. Colors and spacing come from `src/theme`.

## Release checklist

The Android package and iOS bundle identifier are `com.rikuafk.system` in `app.json`.
Change them before the first store build, since they cannot be changed afterwards.
