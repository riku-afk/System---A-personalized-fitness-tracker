module.exports = {
  preset: 'jest-expo',
  // Reanimated runs its JS implementation under Jest (no native module).
  resolver: 'react-native-reanimated/jest/resolver',
  setupFiles: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  // The first render in a cold Jest cache is slow.
  testTimeout: 20000,
  testPathIgnorePatterns: ['/node_modules/', '/.expo/', '/tests/rules/'],
};
