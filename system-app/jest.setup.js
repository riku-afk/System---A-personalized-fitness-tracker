// NetInfo needs native code; use the library's own mock (always online) in every test.
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);
