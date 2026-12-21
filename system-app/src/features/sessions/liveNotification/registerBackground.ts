import { registerLiveBackgroundHandler } from './live';

// Runs as soon as the app's JavaScript loads, also when a notification button wakes the app
// with no screen open. It does nothing on web, iOS and Expo Go.
registerLiveBackgroundHandler();
