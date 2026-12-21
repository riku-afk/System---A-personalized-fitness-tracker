import { Platform } from 'react-native';

/**
 * react-native-body-highlighter gives every body-part `<Path>` an `onPress`. On the web,
 * react-native-svg turns that into responder props and hands them to the DOM, and React DOM
 * warns about each one. It is harmless (production builds never warn, and phones are not
 * affected), so keep the browser console quiet in development by dropping exactly these.
 */
const RESPONDER_PROP =
  /^on(StartShouldSetResponder|ResponderTerminationRequest|ResponderGrant|ResponderMove|ResponderRelease|ResponderTerminate)$/;

/** True for the two React DOM warnings that come from the SVG press props. */
export function isSvgPressWarning(args: readonly unknown[]): boolean {
  const [message, first, second] = args;
  if (typeof message !== 'string') return false;
  if (message.startsWith('Unknown event handler property')) {
    return typeof first === 'string' && RESPONDER_PROP.test(first);
  }
  if (message.startsWith('Received `%s` for a non-boolean attribute `%s`')) {
    return first === true && second === 'accessible';
  }
  return false;
}

if (__DEV__ && Platform.OS === 'web') {
  for (const level of ['error', 'warn'] as const) {
    const original = console[level];
    console[level] = (...args: unknown[]) => {
      if (!isSvgPressWarning(args)) original(...args);
    };
  }
}
