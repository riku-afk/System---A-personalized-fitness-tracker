import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAuth, getReactNativePersistence, initializeAuth } from '@firebase/auth';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';

import { firebaseConfig, isFirebaseConfigured } from '@/lib/env';

if (!isFirebaseConfigured) {
  throw new Error(
    'Firebase is not configured. Copy .env.example to .env and fill in the EXPO_PUBLIC_FIREBASE_* values.',
  );
}

const isFirstInit = getApps().length === 0;

export const app = isFirstInit ? initializeApp(firebaseConfig) : getApp();

/**
 * `@firebase/auth` is mapped to its React Native typings in tsconfig.json, because
 * the default typings omit `getReactNativePersistence`. Auth state persists across launches via AsyncStorage on native. `initializeAuth`
 * may only run once per app, so fast refresh falls back to `getAuth`.
 */
export const auth =
  isFirstInit && Platform.OS !== 'web'
    ? initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })
    : getAuth(app);

export const db = getFirestore(app);
