/**
 * Extends app.json. The Google Sign-In config plugin needs an iOS URL scheme,
 * which is the reversed iOS OAuth client ID. Until EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
 * is set (Android-only testing), a placeholder keeps the config valid.
 */
const SCHEME_PREFIX = 'com.googleusercontent.apps.';

function iosUrlScheme() {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
  const suffix = '.apps.googleusercontent.com';
  if (clientId.endsWith(suffix)) {
    return SCHEME_PREFIX + clientId.slice(0, -suffix.length);
  }
  return SCHEME_PREFIX + 'placeholder';
}

module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    ['@react-native-google-signin/google-signin', { iosUrlScheme: iosUrlScheme() }],
  ],
});
