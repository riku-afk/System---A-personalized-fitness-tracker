import {
  birthdaySchema,
  forgotPasswordSchema,
  loginSchema,
  newUserProfileSchema,
  normalizeUsername,
  passwordSchema,
  planDayHeaderSchema,
  planDaySchema,
  planExerciseSchema,
  profileSetupSchema,
  registerSchema,
  usernameSchema,
} from './schemas';

beforeAll(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 14, 12, 0, 0) });
});
afterAll(() => {
  jest.useRealTimers();
});

describe('usernameSchema', () => {
  it.each(['abc', 'user_1', 'a'.repeat(20), '_x_'])('accepts %s', (value) => {
    expect(usernameSchema.safeParse(value).success).toBe(true);
  });

  it.each(['ab', 'a'.repeat(21), 'Upper', 'has space', 'dash-ed', 'emoji😀x', ''])(
    'rejects %j',
    (value) => {
      expect(usernameSchema.safeParse(value).success).toBe(false);
    },
  );

  it('normalizes typed input to the document id', () => {
    expect(normalizeUsername('  JohnDoe ')).toBe('johndoe');
  });
});

describe('passwordSchema', () => {
  it('requires length, a letter and a number', () => {
    expect(passwordSchema.safeParse('abc12345').success).toBe(true);
    expect(passwordSchema.safeParse('short1').success).toBe(false);
    expect(passwordSchema.safeParse('onlyletters').success).toBe(false);
    expect(passwordSchema.safeParse('12345678').success).toBe(false);
  });
});

describe('birthdaySchema (minimum age 13)', () => {
  it('accepts someone who turns 13 today', () => {
    expect(birthdaySchema.safeParse(new Date(2013, 11, 14)).success).toBe(true);
  });

  it('rejects someone who turns 13 tomorrow', () => {
    expect(birthdaySchema.safeParse(new Date(2013, 11, 15)).success).toBe(false);
  });

  it('rejects future dates and implausible ages', () => {
    expect(birthdaySchema.safeParse(new Date(2027, 0, 1)).success).toBe(false);
    expect(birthdaySchema.safeParse(new Date(1890, 0, 1)).success).toBe(false);
  });

  it('requires a date', () => {
    expect(birthdaySchema.safeParse(undefined).success).toBe(false);
  });
});

const validProfile = {
  username: 'jane_doe',
  sex: 'female' as const,
  birthday: new Date(1995, 5, 15),
  acceptedTerms: true,
};

describe('profileSetupSchema', () => {
  it('accepts a complete profile', () => {
    expect(profileSetupSchema.safeParse(validProfile).success).toBe(true);
  });

  it('requires consent', () => {
    const result = profileSetupSchema.safeParse({ ...validProfile, acceptedTerms: false });
    expect(result.success).toBe(false);
  });

  it('requires a sex', () => {
    expect(profileSetupSchema.safeParse({ ...validProfile, sex: undefined }).success).toBe(false);
  });
});

describe('registerSchema', () => {
  const valid = {
    ...validProfile,
    email: 'jane@example.com',
    password: 'passw0rdok',
    confirmPassword: 'passw0rdok',
  };

  it('accepts valid input', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it('reports mismatched passwords on confirmPassword', () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: 'different1' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['confirmPassword']);
  });

  it('rejects a bad email', () => {
    expect(registerSchema.safeParse({ ...valid, email: 'nope' }).success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('accepts a username or an email', () => {
    expect(loginSchema.safeParse({ identifier: 'jane_doe', password: 'x' }).success).toBe(true);
    expect(loginSchema.safeParse({ identifier: 'jane@example.com', password: 'x' }).success).toBe(
      true,
    );
  });

  it('requires both fields', () => {
    expect(loginSchema.safeParse({ identifier: '  ', password: 'x' }).success).toBe(false);
    expect(loginSchema.safeParse({ identifier: 'jane', password: '' }).success).toBe(false);
  });
});

it('forgotPasswordSchema validates the email', () => {
  expect(forgotPasswordSchema.safeParse({ email: 'jane@example.com' }).success).toBe(true);
  expect(forgotPasswordSchema.safeParse({ email: '' }).success).toBe(false);
});

it('newUserProfileSchema guards the Firestore write', () => {
  const ok = {
    username: 'jane',
    email: 'jane@example.com',
    sex: 'female',
    birthday: new Date(1995, 0, 1),
  };
  expect(newUserProfileSchema.safeParse(ok).success).toBe(true);
  expect(newUserProfileSchema.safeParse({ ...ok, username: 'Jane!' }).success).toBe(false);
  expect(newUserProfileSchema.safeParse({ ...ok, birthday: new Date(2020, 0, 1) }).success).toBe(
    false,
  );
});

describe('planExerciseSchema', () => {
  const valid = {
    id: 'e1',
    name: 'Bench Press',
    sets: 3,
    reps: 10,
    targetWeight: 60,
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps'],
    order: 0,
  };

  it('accepts a valid exercise, with or without a weight', () => {
    expect(planExerciseSchema.safeParse(valid).success).toBe(true);
    expect(planExerciseSchema.safeParse({ ...valid, targetWeight: undefined }).success).toBe(true);
  });

  it.each([
    ['empty name', { name: '  ' }],
    ['zero sets', { sets: 0 }],
    ['too many sets', { sets: 21 }],
    ['fractional reps', { reps: 8.5 }],
    ['NaN reps', { reps: NaN }],
    ['negative weight', { targetWeight: -5 }],
    ['no primary muscle', { primaryMuscles: [] }],
    ['unknown muscle', { primaryMuscles: ['pecs'] }],
    ['muscle both primary and secondary', { secondaryMuscles: ['chest'] }],
  ])('rejects %s', (_label, override) => {
    expect(planExerciseSchema.safeParse({ ...valid, ...override }).success).toBe(false);
  });
});

describe('planDaySchema', () => {
  const exercise = {
    id: 'e1',
    name: 'Squat',
    sets: 5,
    reps: 5,
    primaryMuscles: ['quads'],
    secondaryMuscles: [],
    order: 0,
  };

  it('accepts a training day and a rest day', () => {
    expect(
      planDaySchema.safeParse({ title: 'Legs', restDay: false, exercises: [exercise] }).success,
    ).toBe(true);
    expect(planDaySchema.safeParse({ title: 'Rest', restDay: true, exercises: [] }).success).toBe(
      true,
    );
  });

  it('needs a title', () => {
    expect(
      planDaySchema.safeParse({ title: ' ', restDay: false, exercises: [exercise] }).success,
    ).toBe(false);
  });

  it('needs exercises on a training day, and none on a rest day', () => {
    expect(planDaySchema.safeParse({ title: 'Legs', restDay: false, exercises: [] }).success).toBe(
      false,
    );
    expect(
      planDaySchema.safeParse({ title: 'Rest', restDay: true, exercises: [exercise] }).success,
    ).toBe(false);
  });

  it('limits the number of exercises', () => {
    const many = Array.from({ length: 31 }, () => exercise);
    expect(
      planDaySchema.safeParse({ title: 'Legs', restDay: false, exercises: many }).success,
    ).toBe(false);
  });
});

describe('planDayHeaderSchema', () => {
  it('requires a title unless it is a rest day', () => {
    expect(planDayHeaderSchema.safeParse({ title: '', restDay: false }).success).toBe(false);
    expect(planDayHeaderSchema.safeParse({ title: '', restDay: true }).success).toBe(true);
    expect(planDayHeaderSchema.safeParse({ title: 'Arms', restDay: false }).success).toBe(true);
  });
});
