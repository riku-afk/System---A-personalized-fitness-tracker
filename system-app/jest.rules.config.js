/** Firestore rules tests. Run with `npm run test:rules` (starts the emulator). */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/rules/**/*.test.ts'],
  transform: {
    '^.+\\.tsx?$': ['babel-jest', { presets: ['babel-preset-expo'] }],
  },
  testTimeout: 30000,
};
