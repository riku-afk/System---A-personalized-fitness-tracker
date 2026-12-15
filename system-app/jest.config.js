module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  // The first render in a cold Jest cache is slow.
  testTimeout: 20000,
  testPathIgnorePatterns: ['/node_modules/', '/.expo/', '/tests/rules/'],
};
