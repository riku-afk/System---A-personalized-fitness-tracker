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
      settings: { theme: 'dark', notifications: true, reminderTime: '07:30' },
    });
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
      settings: { theme: 'system', notifications: false, reminderTime: '18:00' },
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

  it('falls back to the system theme for an unknown value', () => {
    const profile = profileFromData('uid1', { ...complete, settings: { theme: 'neon' } });
    expect(profile?.settings.theme).toBe('system');
  });
});
