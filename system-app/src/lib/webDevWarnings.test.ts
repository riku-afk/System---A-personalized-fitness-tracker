import { isSvgPressWarning } from '@/lib/webDevWarnings';

describe('isSvgPressWarning', () => {
  it('matches the responder props react-native-svg leaks onto the DOM', () => {
    for (const name of [
      'onStartShouldSetResponder',
      'onResponderTerminationRequest',
      'onResponderGrant',
      'onResponderMove',
      'onResponderRelease',
      'onResponderTerminate',
    ]) {
      expect(
        isSvgPressWarning(['Unknown event handler property `%s`. It will be ignored.', name]),
      ).toBe(true);
    }
  });

  it('matches the leaked accessible attribute', () => {
    expect(
      isSvgPressWarning([
        'Received `%s` for a non-boolean attribute `%s`.\n\nIf ...',
        true,
        'accessible',
      ]),
    ).toBe(true);
  });

  it('lets every other warning through', () => {
    expect(
      isSvgPressWarning(['Unknown event handler property `%s`. It will be ignored.', 'onFoo']),
    ).toBe(false);
    expect(
      isSvgPressWarning(['Received `%s` for a non-boolean attribute `%s`.', true, 'selected']),
    ).toBe(false);
    expect(isSvgPressWarning(['Each child in a list should have a unique "key" prop.'])).toBe(
      false,
    );
    expect(isSvgPressWarning([new Error('boom')])).toBe(false);
  });
});
