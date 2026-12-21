// The background handler for the workout notification's buttons has to be registered before the
// app starts, so it lives here, ahead of Expo Router's own entry.
import './src/features/sessions/liveNotification/registerBackground';
import 'expo-router/entry';
