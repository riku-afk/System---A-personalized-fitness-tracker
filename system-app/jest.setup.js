// NetInfo needs native code; use the library's own mock (always online) in every test.
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

// AsyncStorage needs native code too; the persisted stores (outbox, guest account...) use its in-memory mock.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
