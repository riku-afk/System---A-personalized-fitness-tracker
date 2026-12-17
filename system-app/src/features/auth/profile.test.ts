import { profileFromData } from './profile';

const ts = (d: Date) => ({ toDate: () => d });
const birthday = new Date(1995, 5, 15);

const complete = {
  username: 'jane',
  email: 'jane@example.com',
  sex: 'female',
  birthday: ts(birthday),
  profileComplete: true,
  xp: 120,
  level: 2,
  streak: { current: 3, best: 5, lastWorkoutDate: '2026-12-13' },
  settings: { theme: 'dark', notifications: true, reminderTime: '07:30' },
};

describe('profileFromData', () => {
  it('maps a complete document', () => {
    expect(profileFromData('uid1', complete)).toEqual({
      uid: 'uid1',
      username: 'jane',
      email: 'jane@example.com',
      sex: 'female',
      birthday,
      profileComplete: true,
      xp: 120,
      level: 2,
      streak: { current: 3, best: 5, lastWorkoutDate: '2026-12-13' },
      settings: { theme: 'dark', notifications: true, reminderTime: '07:30', restSeconds: 90 },
      totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 },
      achievements: {},
      coins: 0,
      lastRewardDay: 0,
      pet: null,
    });
  });

  it('reads lifetime totals and earned badges', () => {
    const profile = profileFromData('uid1', {
      ...complete,
      totals: { workouts: 4, sets: 40, volume: 5000.5, seconds: 3600 },
      achievements: { 'first-workout': '2026-12-01', bad: 5 },
    });
    expect(profile?.totals).toEqual({ workouts: 4, sets: 40, volume: 5000.5, seconds: 3600 });
    expect(profile?.achievements).toEqual({ 'first-workout': '2026-12-01' });
  });

  it('fills defaults for missing optional fields', () => {
    const profile = profileFromData('uid1', {
      username: 'jane',
      email: 'jane@example.com',
      sex: 'male',
      birthday: ts(birthday),
    });
    expect(profile).toMatchObject({
      profileComplete: false,
      xp: 0,
      level: 1,
      streak: { current: 0, best: 0, lastWorkoutDate: null },
      totals: { workouts: 0, sets: 0, volume: 0, seconds: 0 },
      achievements: {},
      settings: { theme: 'system', notifications: false, reminderTime: '18:00', restSeconds: 90 },
    });
  });

  it.each([
    ['missing username', { ...complete, username: undefined }],
    ['invalid sex', { ...complete, sex: 'x' }],
    ['birthday not a timestamp', { ...complete, birthday: '1995-06-15' }],
    ['not an object', null],
  ])('returns null for %s', (_label, data) => {
    expect(profileFromData('uid1', data)).toBeNull();
  });

  it('reads the rest between sets, and falls back to 90 seconds for a value that is not valid', () => {
    const read = (restSeconds: unknown) =>
      profileFromData('uid1', { ...complete, settings: { ...complete.settings, restSeconds } })
        ?.settings.restSeconds;
    expect(read(120)).toBe(120);
    expect(read(5)).toBe(90);
    expect(read(90.5)).toBe(90);
    expect(read('2 min')).toBe(90);
    expect(read(undefined)).toBe(90);
  });

  it('falls back to the system theme for an unknown value', () => {
    const profile = profileFromData('uid1', { ...complete, settings: { theme: 'neon' } });
    expect(profile?.settings.theme).toBe('system');
  });
});
