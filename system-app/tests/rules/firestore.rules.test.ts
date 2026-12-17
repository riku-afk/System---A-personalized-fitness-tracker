import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import {
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  runTransaction,
  where,
  serverTimestamp,
  setLogLevel,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

// Denied writes are expected here; keep the SDK from logging each one.
setLogLevel('silent');

let env: RulesTestEnvironment;

const ALICE = { uid: 'alice', email: 'alice@example.com' };
const BOB = { uid: 'bob', email: 'bob@example.com' };

const asUser = (u: { uid: string; email: string }) =>
  env.authenticatedContext(u.uid, { email: u.email }).firestore();
const asGuest = () => env.unauthenticatedContext().firestore();

type Db = ReturnType<typeof asGuest>;

/** Today as the rules see it (the server's UTC date), as yyyymmdd. */
const utcDay = (offsetDays = 0) => {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
};

/** A valid `users/{uid}` document. Override fields to build invalid ones. */
function userDoc(
  u: { email: string },
  username: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    username,
    email: u.email,
    sex: 'female',
    birthday: Timestamp.fromDate(new Date('1995-06-15')),
    profileComplete: true,
    createdAt: serverTimestamp(),
    consentAcceptedAt: serverTimestamp(),
    xp: 0,
    level: 1,
    streak: { current: 0, best: 0, lastWorkoutDate: null },
    settings: { theme: 'system', notifications: false, reminderTime: '18:00' },
    ...overrides,
  };
}

/** Mirrors the app: claim the username and create the profile in one batch. */
async function register(
  db: Db,
  u: { uid: string; email: string },
  username: string,
  userOverrides: Record<string, unknown> = {},
) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'usernames', username), { uid: u.uid, email: u.email });
  batch.set(doc(db, 'users', u.uid), userDoc(u, username, userOverrides));
  return batch.commit();
}

/** Seed data, bypassing rules. */
async function seed(fn: (db: Db) => Promise<void>) {
  await env.withSecurityRulesDisabled(async (ctx) => fn(ctx.firestore()));
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-system',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

describe('default', () => {
  it('denies collections that have no rules', async () => {
    await assertFails(getDoc(doc(asUser(ALICE), 'widgets', 'x')));
    await assertFails(setDoc(doc(asUser(ALICE), 'widgets', 'x'), { name: 'x' }));
    await assertFails(getDoc(doc(asUser(ALICE), 'users', 'alice', 'settings', 'x')));
  });
});

describe('usernames', () => {
  beforeEach(async () => {
    await seed((db) => setDoc(doc(db, 'usernames', 'bob'), { uid: BOB.uid, email: BOB.email }));
  });

  it('can be read by anyone with get (login lookup)', async () => {
    await assertSucceeds(getDoc(doc(asGuest(), 'usernames', 'bob')));
  });

  it('cannot be listed', async () => {
    await assertFails(getDocs(collection(asGuest(), 'usernames')));
    await assertFails(getDocs(collection(asUser(ALICE), 'usernames')));
  });

  it('can be claimed by a signed-in user for themselves', async () => {
    await assertSucceeds(
      setDoc(doc(asUser(ALICE), 'usernames', 'alice'), { uid: ALICE.uid, email: ALICE.email }),
    );
  });

  it('accepts an email that differs only in case', async () => {
    await assertSucceeds(
      setDoc(doc(asUser(ALICE), 'usernames', 'alice'), {
        uid: ALICE.uid,
        email: 'Alice@Example.com',
      }),
    );
  });

  it('cannot be claimed while signed out', async () => {
    await assertFails(
      setDoc(doc(asGuest(), 'usernames', 'ghost'), { uid: ALICE.uid, email: ALICE.email }),
    );
  });

  it('cannot be claimed for another uid', async () => {
    await assertFails(
      setDoc(doc(asUser(ALICE), 'usernames', 'alice'), { uid: BOB.uid, email: ALICE.email }),
    );
  });

  it('cannot map to someone else’s email', async () => {
    await assertFails(
      setDoc(doc(asUser(ALICE), 'usernames', 'alice'), { uid: ALICE.uid, email: BOB.email }),
    );
  });

  it('cannot be taken over once claimed', async () => {
    await assertFails(
      setDoc(doc(asUser(ALICE), 'usernames', 'bob'), { uid: ALICE.uid, email: ALICE.email }),
    );
  });

  it.each(['ab', 'a'.repeat(21), 'Alice', 'al ice', 'al-ice'])(
    'rejects invalid name %s',
    async (name) => {
      await assertFails(
        setDoc(doc(asUser(ALICE), 'usernames', name), { uid: ALICE.uid, email: ALICE.email }),
      );
    },
  );

  it('rejects extra fields', async () => {
    await assertFails(
      setDoc(doc(asUser(ALICE), 'usernames', 'alice'), {
        uid: ALICE.uid,
        email: ALICE.email,
        admin: true,
      }),
    );
  });

  it('cannot be updated, even by the owner', async () => {
    await assertFails(
      updateDoc(doc(asUser(BOB), 'usernames', 'bob'), { email: 'new@example.com' }),
    );
  });

  it('can be released only by its owner', async () => {
    await assertFails(deleteDoc(doc(asUser(ALICE), 'usernames', 'bob')));
    await assertSucceeds(deleteDoc(doc(asUser(BOB), 'usernames', 'bob')));
  });
});

describe('users', () => {
  it('can be created together with the username claim', async () => {
    await assertSucceeds(register(asUser(ALICE), ALICE, 'alice'));
  });

  it('cannot be created without claiming the username', async () => {
    await assertFails(setDoc(doc(asUser(ALICE), 'users', 'alice'), userDoc(ALICE, 'alice')));
  });

  it('cannot be created with a username claimed by someone else', async () => {
    await seed((db) => setDoc(doc(db, 'usernames', 'bob'), { uid: BOB.uid, email: BOB.email }));
    await assertFails(setDoc(doc(asUser(ALICE), 'users', 'alice'), userDoc(ALICE, 'bob')));
  });

  it('cannot be created for another uid', async () => {
    await assertFails(register(asUser(ALICE), BOB, 'bob'));
  });

  it('rejects users younger than 13', async () => {
    const recent = new Date();
    recent.setFullYear(recent.getFullYear() - 10);
    await assertFails(
      register(asUser(ALICE), ALICE, 'alice', { birthday: Timestamp.fromDate(recent) }),
    );
  });

  it('rejects a spoofed starting XP or level', async () => {
    await assertFails(register(asUser(ALICE), ALICE, 'alice', { xp: 9999 }));
    await assertFails(register(asUser(ALICE), ALICE, 'alice', { level: 50 }));
  });

  it('rejects a client-supplied createdAt', async () => {
    await assertFails(
      register(asUser(ALICE), ALICE, 'alice', {
        createdAt: Timestamp.fromDate(new Date('2000-01-01')),
      }),
    );
  });

  it('rejects unknown fields and invalid sex', async () => {
    await assertFails(register(asUser(ALICE), ALICE, 'alice', { isAdmin: true }));
    await assertFails(register(asUser(ALICE), ALICE, 'alice', { sex: 'other' }));
  });

  it('rejects an email that is not the account email', async () => {
    await assertFails(register(asUser(ALICE), ALICE, 'alice', { email: BOB.email }));
  });

  describe('once created', () => {
    beforeEach(async () => {
      await assertSucceeds(register(asUser(ALICE), ALICE, 'alice'));
    });

    it('is readable only by its owner', async () => {
      await assertSucceeds(getDoc(doc(asUser(ALICE), 'users', 'alice')));
      await assertFails(getDoc(doc(asUser(BOB), 'users', 'alice')));
      await assertFails(getDoc(doc(asGuest(), 'users', 'alice')));
    });

    it('lets the owner update settings and streak', async () => {
      await assertSucceeds(
        updateDoc(doc(asUser(ALICE), 'users', 'alice'), {
          'settings.theme': 'dark',
          streak: { current: 1, best: 1, lastWorkoutDate: '2026-12-14' },
        }),
      );
    });

    describe('XP and level', () => {
      const workout = (over: Record<string, unknown> = {}) => ({
        title: 'Push',
        dayOfWeek: 'mon',
        exercises: [
          {
            exerciseId: 'e1',
            name: 'Bench Press',
            primaryMuscles: ['chest'],
            secondaryMuscles: [],
            sets: [{ reps: 10, weight: 60, done: true }],
          },
        ],
        totalVolume: 600,
        totalSets: 1,
        xpEarned: 60,
        startedAt: Timestamp.fromDate(new Date(Date.now() - 45 * 60 * 1000)),
        endedAt: serverTimestamp(),
        ...over,
      });
      const userRef = (db: Db) => doc(db, 'users', 'alice');
      const sessionRef = (db: Db, id: string) => doc(db, 'users', 'alice', 'sessions', id);

      /** Mirrors the app: the workout and the profile update in one batch. */
      const finishWorkout = (
        sessionOver: Record<string, unknown>,
        userOver: Record<string, unknown>,
        id = 'w1',
      ) => {
        const db = asUser(ALICE);
        const batch = writeBatch(db);
        batch.set(sessionRef(db, id), workout(sessionOver));
        batch.update(userRef(db), { lastSessionId: id, lastRewardDay: utcDay(), ...userOver });
        return batch.commit();
      };

      it('rises by exactly what the saved workout earned', async () => {
        await assertSucceeds(finishWorkout({ xpEarned: 60 }, { xp: 60 }));
      });

      it('lets a workout that earned nothing leave XP alone', async () => {
        await assertSucceeds(finishWorkout({ xpEarned: 0 }, { xp: 0 }));
      });

      it('lets level rise with the XP that pays for it', async () => {
        await assertSucceeds(finishWorkout({ xpEarned: 100 }, { xp: 100, level: 2 }));
      });

      it('saves the streak, lifetime totals and badges with the workout', async () => {
        await assertSucceeds(
          finishWorkout(
            { xpEarned: 60 },
            {
              xp: 60,
              streak: { current: 2, best: 3, lastWorkoutDate: '2026-12-15' },
              totals: { workouts: 4, sets: 40, volume: 12000.5, seconds: 5000 },
              achievements: { 'first-workout': '2026-12-15' },
            },
          ),
        );
      });

      it('rejects XP raised with no workout', async () => {
        await assertFails(updateDoc(userRef(asUser(ALICE)), { xp: 40 }));
        await assertFails(updateDoc(userRef(asUser(ALICE)), { xp: 40, lastSessionId: 'ghost' }));
      });

      it('rejects XP that does not match the workout', async () => {
        await assertFails(finishWorkout({ xpEarned: 60 }, { xp: 90 }));
        await assertFails(finishWorkout({ xpEarned: 60 }, { xp: 30 }));
      });

      it('rejects reusing a workout that was already saved', async () => {
        await seed((db) => setDoc(sessionRef(db, 'old'), workout({ endedAt: Timestamp.now() })));
        await assertFails(updateDoc(userRef(asUser(ALICE)), { xp: 60, lastSessionId: 'old' }));
      });

      it('rejects XP going down', async () => {
        await seed((db) => updateDoc(userRef(db), { xp: 200, level: 2 }));
        await assertFails(finishWorkout({ xpEarned: 0 }, { xp: 100, level: 1 }));
      });

      it('rejects a level the XP cannot pay for', async () => {
        await assertFails(updateDoc(userRef(asUser(ALICE)), { level: 50 }));
        await assertFails(finishWorkout({ xpEarned: 60 }, { xp: 60, level: 3 }));
      });

      it('rejects a level below 1 and fractional XP', async () => {
        await assertFails(updateDoc(userRef(asUser(ALICE)), { level: 0 }));
        await assertFails(finishWorkout({ xpEarned: 60 }, { xp: 60.5 }));
      });

      it.each([
        [
          'a best streak below the current one',
          { streak: { current: 5, best: 2, lastWorkoutDate: null } },
        ],
        ['a negative streak', { streak: { current: -1, best: 0, lastWorkoutDate: null } }],
        ['streak that is not a map', { streak: 7 }],
        [
          'totals with an unknown field',
          { totals: { workouts: 1, sets: 1, volume: 1, seconds: 1, gems: 9 } },
        ],
        ['negative totals', { totals: { workouts: -1, sets: 0, volume: 0, seconds: 0 } }],
        [
          'fractional workout counts',
          { totals: { workouts: 1.5, sets: 0, volume: 0, seconds: 0 } },
        ],
        ['achievements that are not a map', { achievements: ['first-workout'] }],
      ])('rejects %s', async (_label, over) => {
        await assertFails(updateDoc(userRef(asUser(ALICE)), over));
      });
    });

    it('keeps email and createdAt immutable', async () => {
      await assertFails(
        updateDoc(doc(asUser(ALICE), 'users', 'alice'), { email: 'x@example.com' }),
      );
      await assertFails(
        updateDoc(doc(asUser(ALICE), 'users', 'alice'), { createdAt: Timestamp.now() }),
      );
    });

    it('rejects updates from other users', async () => {
      await assertFails(updateDoc(doc(asUser(BOB), 'users', 'alice'), { xp: 10 }));
    });

    it('rejects switching to a username that is not claimed', async () => {
      await assertFails(updateDoc(doc(asUser(ALICE), 'users', 'alice'), { username: 'alice2' }));
    });

    it('allows switching username when claimed in the same batch', async () => {
      const db = asUser(ALICE);
      const batch = writeBatch(db);
      batch.set(doc(db, 'usernames', 'alice2'), { uid: ALICE.uid, email: ALICE.email });
      batch.update(doc(db, 'users', 'alice'), { username: 'alice2' });
      await assertSucceeds(batch.commit());
    });

    it('lets the owner rename, releasing the old username in the same batch', async () => {
      const db = asUser(ALICE);
      const batch = writeBatch(db);
      batch.set(doc(db, 'usernames', 'alice2'), { uid: ALICE.uid, email: ALICE.email });
      batch.delete(doc(db, 'usernames', 'alice'));
      batch.update(doc(db, 'users', 'alice'), { username: 'alice2', sex: 'male' });
      await assertSucceeds(batch.commit());
      // The old name is free for someone else now.
      await assertSucceeds(
        setDoc(doc(asUser(BOB), 'usernames', 'alice'), { uid: BOB.uid, email: BOB.email }),
      );
    });

    it('does not let anyone release a username they do not own', async () => {
      await assertFails(deleteDoc(doc(asUser(BOB), 'usernames', 'alice')));
    });

    it('lets the owner change theme, reminder and notifications', async () => {
      const ref = doc(asUser(ALICE), 'users', 'alice');
      await assertSucceeds(updateDoc(ref, { 'settings.theme': 'light' }));
      await assertSucceeds(updateDoc(ref, { 'settings.notifications': true }));
      await assertSucceeds(updateDoc(ref, { 'settings.reminderTime': '06:30' }));
    });

    it('lets the owner set the rest between sets', async () => {
      const ref = doc(asUser(ALICE), 'users', 'alice');
      await assertSucceeds(updateDoc(ref, { 'settings.restSeconds': 120 }));
    });

    it.each([
      ['an unknown theme', { 'settings.theme': 'neon' }],
      ['notifications that are not a boolean', { 'settings.notifications': 'yes' }],
      ['a reminder time that is not HH:mm', { 'settings.reminderTime': '6pm' }],
      ['a reminder hour of 24', { 'settings.reminderTime': '24:00' }],
      ['a reminder minute of 60', { 'settings.reminderTime': '10:60' }],
      ['a rest that is not a whole number', { 'settings.restSeconds': 90.5 }],
      ['a rest of under 15 seconds', { 'settings.restSeconds': 5 }],
      ['a rest of over 10 minutes', { 'settings.restSeconds': 601 }],
      ['settings that are not a map', { settings: 'dark' }],
    ])('rejects %s', async (_label, over) => {
      await assertFails(updateDoc(doc(asUser(ALICE), 'users', 'alice'), over));
    });

    it('can be deleted only by its owner', async () => {
      await assertFails(deleteDoc(doc(asUser(BOB), 'users', 'alice')));
      await assertSucceeds(deleteDoc(doc(asUser(ALICE), 'users', 'alice')));
    });
  });
});

describe('users/{uid}/plan/{day}', () => {
  const exercise = {
    id: 'e1',
    name: 'Bench Press',
    sets: 3,
    reps: 10,
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps'],
    order: 0,
  };
  const trainingDay = (over: Record<string, unknown> = {}) => ({
    title: 'Push',
    restDay: false,
    exercises: [exercise],
    updatedAt: serverTimestamp(),
    ...over,
  });
  const planDoc = (db: Db, uid: string, day: string) => doc(db, 'users', uid, 'plan', day);

  it('lets the owner save a training day and read it back', async () => {
    await assertSucceeds(setDoc(planDoc(asUser(ALICE), 'alice', 'mon'), trainingDay()));
    await assertSucceeds(getDoc(planDoc(asUser(ALICE), 'alice', 'mon')));
  });

  it('lets the owner save a rest day with no exercises', async () => {
    await assertSucceeds(
      setDoc(
        planDoc(asUser(ALICE), 'alice', 'sun'),
        trainingDay({ title: 'Rest day', restDay: true, exercises: [] }),
      ),
    );
  });

  it('lets the owner update and delete a day', async () => {
    await assertSucceeds(setDoc(planDoc(asUser(ALICE), 'alice', 'tue'), trainingDay()));
    await assertSucceeds(
      setDoc(planDoc(asUser(ALICE), 'alice', 'tue'), trainingDay({ title: 'Pull' })),
    );
    await assertSucceeds(deleteDoc(planDoc(asUser(ALICE), 'alice', 'tue')));
  });

  it('keeps other users and guests out', async () => {
    await seed((db) =>
      setDoc(planDoc(db, 'alice', 'mon'), { title: 'Push', restDay: false, exercises: [exercise] }),
    );
    await assertFails(getDoc(planDoc(asUser(BOB), 'alice', 'mon')));
    await assertFails(getDoc(planDoc(asGuest(), 'alice', 'mon')));
    await assertFails(setDoc(planDoc(asUser(BOB), 'alice', 'mon'), trainingDay()));
    await assertFails(deleteDoc(planDoc(asUser(BOB), 'alice', 'mon')));
  });

  it('rejects days that are not mon-sun', async () => {
    await assertFails(setDoc(planDoc(asUser(ALICE), 'alice', 'monday'), trainingDay()));
    await assertFails(setDoc(planDoc(asUser(ALICE), 'alice', 'xyz'), trainingDay()));
  });

  it.each([
    ['an empty title', { title: '' }],
    ['a title over 30 characters', { title: 'x'.repeat(31) }],
    ['a non-boolean restDay', { restDay: 'no' }],
    ['a training day without exercises', { exercises: [] }],
    ['a rest day with exercises', { restDay: true }],
    ['more than 30 exercises', { exercises: Array.from({ length: 31 }, () => exercise) }],
    ['exercises that are not a list', { exercises: 'bench' }],
    ['a client-supplied timestamp', { updatedAt: Timestamp.fromDate(new Date('2000-01-01')) }],
    ['unknown fields', { isPublic: true }],
  ])('rejects %s', async (_label, over) => {
    await assertFails(setDoc(planDoc(asUser(ALICE), 'alice', 'wed'), trainingDay(over)));
  });
});

describe('users/{uid}/sessions/{id}', () => {
  const loggedExercise = {
    exerciseId: 'e1',
    name: 'Bench Press',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps'],
    sets: [{ reps: 10, weight: 60, done: true }],
  };
  const session = (over: Record<string, unknown> = {}) => ({
    title: 'Push',
    dayOfWeek: 'mon',
    exercises: [loggedExercise],
    totalVolume: 600,
    totalSets: 1,
    xpEarned: 0,
    startedAt: Timestamp.fromDate(new Date(Date.now() - 45 * 60 * 1000)),
    endedAt: serverTimestamp(),
    ...over,
  });
  const sessionDoc = (db: Db, uid: string, id: string) => doc(db, 'users', uid, 'sessions', id);

  it('lets the owner save a finished workout, read it, list it and delete it', async () => {
    const db = asUser(ALICE);
    await assertSucceeds(setDoc(sessionDoc(db, 'alice', 's1'), session()));
    await assertSucceeds(getDoc(sessionDoc(db, 'alice', 's1')));
    await assertSucceeds(getDocs(collection(db, 'users', 'alice', 'sessions')));
    await assertSucceeds(deleteDoc(sessionDoc(db, 'alice', 's1')));
  });

  it('allows XP up to the cap: 10 a set, 75 of bonuses, +50% streak', async () => {
    const db = asUser(ALICE);
    // One set: (10 + 75) * 1.5 = 127.5, so 127 is the most.
    await assertSucceeds(setDoc(sessionDoc(db, 'alice', 'cap1'), session({ xpEarned: 127 })));
    // Ten sets: (100 + 75) * 1.5 = 262.5.
    await assertSucceeds(
      setDoc(sessionDoc(db, 'alice', 'cap10'), session({ totalSets: 10, xpEarned: 262 })),
    );
    await assertFails(
      setDoc(sessionDoc(db, 'alice', 'over10'), session({ totalSets: 10, xpEarned: 263 })),
    );
  });

  it('keeps history immutable: a saved workout cannot be edited', async () => {
    await seed((db) =>
      setDoc(sessionDoc(db, 'alice', 's2'), {
        ...session(),
        endedAt: Timestamp.fromDate(new Date()),
      }),
    );
    await assertFails(updateDoc(sessionDoc(asUser(ALICE), 'alice', 's2'), { totalVolume: 99999 }));
    await assertFails(setDoc(sessionDoc(asUser(ALICE), 'alice', 's2'), session()));
  });

  it('keeps other users and guests out', async () => {
    await seed((db) =>
      setDoc(sessionDoc(db, 'alice', 's3'), {
        ...session(),
        endedAt: Timestamp.fromDate(new Date()),
      }),
    );
    await assertFails(getDoc(sessionDoc(asUser(BOB), 'alice', 's3')));
    await assertFails(getDoc(sessionDoc(asGuest(), 'alice', 's3')));
    await assertFails(getDocs(collection(asUser(BOB), 'users', 'alice', 'sessions')));
    await assertFails(setDoc(sessionDoc(asUser(BOB), 'alice', 's4'), session()));
    await assertFails(deleteDoc(sessionDoc(asUser(BOB), 'alice', 's3')));
  });

  it('rejects ids that are not plain alphanumerics', async () => {
    await assertFails(setDoc(sessionDoc(asUser(ALICE), 'alice', 'bad-id'), session()));
    await assertFails(setDoc(sessionDoc(asUser(ALICE), 'alice', 'x'.repeat(41)), session()));
  });

  it.each([
    ['an empty title', { title: '' }],
    ['a title over 30 characters', { title: 'x'.repeat(31) }],
    ['an unknown day', { dayOfWeek: 'someday' }],
    ['no exercises', { exercises: [] }],
    ['more than 40 exercises', { exercises: Array.from({ length: 41 }, () => loggedExercise) }],
    ['exercises that are not a list', { exercises: 'bench' }],
    ['negative volume', { totalVolume: -1 }],
    ['volume that is not a number', { totalVolume: '600' }],
    ['zero sets', { totalSets: 0 }],
    ['fractional sets', { totalSets: 1.5 }],
    ['self-awarded XP beyond the cap for one set', { xpEarned: 128 }],
    ['negative XP', { xpEarned: -1 }],
    ['fractional XP', { xpEarned: 10.5 }],
    ['an end time long in the past', { endedAt: Timestamp.fromDate(new Date('2000-01-01')) }],
    [
      'an end time in the future',
      { endedAt: Timestamp.fromDate(new Date(Date.now() + 3_600_000)) },
    ],
    [
      'an end time before the start',
      { endedAt: Timestamp.fromDate(new Date(Date.now() - 3 * 3_600_000)) },
    ],
    ['an end time that is not a timestamp', { endedAt: 'later' }],
    [
      'a start time in the future',
      { startedAt: Timestamp.fromDate(new Date(Date.now() + 3_600_000)) },
    ],
    ['a start time that is not a timestamp', { startedAt: 'now' }],
    ['unknown fields', { isPublic: true }],
  ])('rejects %s', async (_label, over) => {
    await assertFails(setDoc(sessionDoc(asUser(ALICE), 'alice', 's9'), session(over)));
  });

  it('keeps the real end time of a workout that was finished offline and synced later', async () => {
    const hours = (n: number) => Timestamp.fromDate(new Date(Date.now() - n * 3_600_000));
    const late = session({ startedAt: hours(5), endedAt: hours(4) });
    await assertSucceeds(setDoc(sessionDoc(asUser(ALICE), 'alice', 'late1'), late));
    // A few days offline is fine; more than 90 days is not.
    const days = (n: number) => Timestamp.fromDate(new Date(Date.now() - n * 86_400_000));
    await assertSucceeds(
      setDoc(
        sessionDoc(asUser(ALICE), 'alice', 'late2'),
        session({ startedAt: days(3), endedAt: days(3) }),
      ),
    );
    await assertFails(
      setDoc(
        sessionDoc(asUser(ALICE), 'alice', 'late3'),
        session({ startedAt: days(91), endedAt: days(91) }),
      ),
    );
  });

  describe('workouts imported from a guest account', () => {
    const days = (n: number) => Timestamp.fromDate(new Date(Date.now() - n * 86_400_000));

    it('may be older than 90 days when flagged as imported', async () => {
      const old = session({ startedAt: days(400), endedAt: days(400), imported: true });
      await assertSucceeds(setDoc(sessionDoc(asUser(ALICE), 'alice', 'imp1'), old));
    });

    it('is still refused when old and not flagged', async () => {
      const old = session({ startedAt: days(400), endedAt: days(400) });
      await assertFails(setDoc(sessionDoc(asUser(ALICE), 'alice', 'imp2'), old));
    });

    it('cannot end in the future or before it started, flagged or not', async () => {
      const future = Timestamp.fromDate(new Date(Date.now() + 3_600_000));
      await assertFails(
        setDoc(
          sessionDoc(asUser(ALICE), 'alice', 'imp3'),
          session({ startedAt: days(5), endedAt: future, imported: true }),
        ),
      );
      await assertFails(
        setDoc(
          sessionDoc(asUser(ALICE), 'alice', 'imp4'),
          session({ startedAt: days(5), endedAt: days(6), imported: true }),
        ),
      );
    });

    it('only accepts imported: true, and keeps the XP cap', async () => {
      const db = asUser(ALICE);
      await assertFails(
        setDoc(sessionDoc(db, 'alice', 'imp5'), session({ endedAt: days(1), imported: false })),
      );
      await assertFails(
        setDoc(
          sessionDoc(db, 'alice', 'imp6'),
          session({ startedAt: days(400), endedAt: days(400), imported: true, xpEarned: 128 }),
        ),
      );
    });

    it('moves XP only through the profile write that saves it, like any workout', async () => {
      const db = asUser(ALICE);
      await seed((admin) => register(admin, ALICE, 'alice'));
      const old = session({
        startedAt: days(400),
        endedAt: days(400),
        imported: true,
        xpEarned: 60,
      });
      const batch = writeBatch(db);
      batch.set(sessionDoc(db, 'alice', 'imp7'), old);
      batch.update(doc(db, 'users', 'alice'), { xp: 60, lastSessionId: 'imp7' });
      await assertSucceeds(batch.commit());

      // Raising XP with no workout behind it is still refused.
      await assertFails(updateDoc(doc(db, 'users', 'alice'), { xp: 500, lastSessionId: 'nope' }));
    });
  });

  it('rejects a workout with a missing field', async () => {
    const { totalSets: _omit, ...withoutSets } = session();
    await assertFails(setDoc(sessionDoc(asUser(ALICE), 'alice', 's10'), withoutSets));
  });
});

describe('rewards, coins and Pip', () => {
  const userRef = (db: Db) => doc(db, 'users', 'alice');
  const sessionRef = (db: Db, id: string) => doc(db, 'users', 'alice', 'sessions', id);
  const claimRef = (db: Db, id: string) => doc(db, 'users', 'alice', 'claims', id);
  const now = () => Date.now();
  // A fixed moment for Pip's timestamps, so a write that should leave one alone really does.
  const PET_T = now();
  const pet = (over: Record<string, unknown> = {}) => ({
    name: 'Pip',
    fullness: 60,
    fullnessAt: PET_T,
    happiness: 60,
    happinessAt: PET_T,
    used: {},
    lastItem: null,
    guideSeen: false,
    hints: [],
    ...over,
  });
  const workout = (over: Record<string, unknown> = {}) => ({
    title: 'Push',
    dayOfWeek: 'mon',
    exercises: [
      {
        exerciseId: 'e1',
        name: 'Bench Press',
        primaryMuscles: ['chest'],
        secondaryMuscles: [],
        sets: [{ reps: 10, weight: 60, done: true }],
      },
    ],
    totalVolume: 600,
    totalSets: 1,
    xpEarned: 60,
    startedAt: Timestamp.fromDate(new Date(Date.now() - 45 * 60 * 1000)),
    endedAt: serverTimestamp(),
    ...over,
  });
  const finish = (
    userOver: Record<string, unknown>,
    sessionOver: Record<string, unknown> = {},
    id = 'w1',
  ) => {
    const db = asUser(ALICE);
    const batch = writeBatch(db);
    batch.set(sessionRef(db, id), workout(sessionOver));
    batch.update(userRef(db), { lastSessionId: id, ...userOver });
    return batch.commit();
  };

  beforeEach(async () => {
    await seed((db) => register(db, ALICE, 'alice'));
  });

  describe('one rewarded workout a day', () => {
    it('lets a workout set today as the reward day', async () => {
      await assertSucceeds(finish({ xp: 60, lastRewardDay: utcDay() }));
    });

    it('lets tomorrow in (time zones) but not later', async () => {
      await assertSucceeds(finish({ xp: 60, lastRewardDay: utcDay(1) }));
      await assertFails(finish({ xp: 60, lastRewardDay: utcDay(3) }, {}, 'w2'));
    });

    it('rejects a second rewarded workout on the same day', async () => {
      await seed((db) => updateDoc(userRef(db), { xp: 60, lastRewardDay: utcDay() }));
      await assertFails(finish({ xp: 120, lastRewardDay: utcDay() }));
      await assertFails(finish({ xp: 120 }));
    });

    it('rejects XP that rises without moving the reward day', async () => {
      await assertFails(finish({ xp: 60 }));
    });

    it('rejects moving the reward day back, or forward with no workout', async () => {
      await seed((db) => updateDoc(userRef(db), { xp: 60, lastRewardDay: utcDay() }));
      await assertFails(updateDoc(userRef(asUser(ALICE)), { lastRewardDay: utcDay(-5) }));
      await assertFails(updateDoc(userRef(asUser(ALICE)), { lastRewardDay: utcDay(1) }));
    });
  });

  describe('workout XP ceiling', () => {
    const place = (over: Record<string, unknown>) =>
      setDoc(sessionRef(asUser(ALICE), 'cap'), workout(over));

    it('counts at most 40 sets', async () => {
      // 40 sets: (400 + 75) * 1.5 = 712.
      await assertSucceeds(place({ totalSets: 60, xpEarned: 712 }));
      await assertFails(
        setDoc(sessionRef(asUser(ALICE), 'cap2'), workout({ totalSets: 60, xpEarned: 713 })),
      );
    });

    it('counts one set per 10 seconds of the workout, plus two minutes', async () => {
      const startedAt = Timestamp.fromDate(new Date(Date.now() - 60_000));
      // 60 s + 120 s = 18 sets: (180 + 75) * 1.5 = 382.
      await assertSucceeds(place({ totalSets: 30, xpEarned: 382, startedAt }));
      await assertFails(
        setDoc(
          sessionRef(asUser(ALICE), 'cap3'),
          workout({ totalSets: 30, xpEarned: 383, startedAt }),
        ),
      );
    });

    it('does not apply to workouts moved over from the guest account', async () => {
      const old = Timestamp.fromDate(new Date(Date.now() - 400 * 86_400_000));
      await assertSucceeds(
        place({ startedAt: old, endedAt: old, imported: true, totalSets: 60, xpEarned: 1000 }),
      );
    });
  });

  describe('coins', () => {
    it('starts at none, and cannot be set on a new profile', async () => {
      await assertFails(register(asUser(BOB), BOB, 'bob', { coins: 500 }));
    });

    it('rejects coins out of thin air', async () => {
      await assertFails(updateDoc(userRef(asUser(ALICE)), { coins: 500 }));
    });

    it('pays 50 coins when Pip hatches, and not a coin more', async () => {
      await assertFails(updateDoc(userRef(asUser(ALICE)), { pet: pet(), coins: 51 }));
      await assertSucceeds(updateDoc(userRef(asUser(ALICE)), { pet: pet(), coins: 50 }));
    });

    it('does not pay the welcome gift twice', async () => {
      await seed((db) => updateDoc(userRef(db), { pet: pet(), coins: 50 }));
      await assertFails(updateDoc(userRef(asUser(ALICE)), { pet: pet(), coins: 100 }));
    });

    it('pays level-up coins with a workout, up to 100 a level', async () => {
      await assertSucceeds(
        finish({ xp: 100, level: 2, lastRewardDay: utcDay(), coins: 100 }, { xpEarned: 100 }),
      );
    });

    it('rejects coins from a workout that gained no level, or too many', async () => {
      await assertFails(finish({ xp: 60, lastRewardDay: utcDay(), coins: 5 }));
      await assertFails(
        finish({ xp: 100, level: 2, lastRewardDay: utcDay(), coins: 101 }, { xpEarned: 100 }, 'w2'),
      );
    });
  });

  describe('using an item', () => {
    beforeEach(async () => {
      await seed((db) => updateDoc(userRef(db), { pet: pet(), coins: 50 }));
    });

    const use = (item: string, over: Record<string, unknown>, coins: number) =>
      updateDoc(userRef(asUser(ALICE)), {
        pet: pet({ lastItem: item, used: { [item]: now() }, ...over }),
        coins,
      });

    it('takes the price and feeds Pip', async () => {
      await assertSucceeds(use('pear', { fullness: 80 }, 40));
      await assertSucceeds(use('oats', { fullness: 100, fullnessAt: now() }, 20));
    });

    it('takes the price and plays with Pip', async () => {
      await assertSucceeds(use('ball', { happiness: 85 }, 40));
    });

    it('rejects paying less than the price, or being paid', async () => {
      await assertFails(use('oats', { fullness: 100 }, 45));
      await assertFails(use('pear', { fullness: 80 }, 50));
      await assertFails(use('pear', { fullness: 80 }, 60));
    });

    it('rejects more than the item gives', async () => {
      await assertFails(use('pear', { fullness: 100 }, 40));
      await assertFails(use('brush', { happiness: 100 }, 44));
    });

    it('rejects an item that changes the wrong need', async () => {
      await assertFails(use('pear', { happiness: 90 }, 40));
    });

    it('rejects an item that is not in the shop', async () => {
      await assertFails(use('golden-bone', { fullness: 100 }, 49));
    });

    it('rejects changing Pip for free', async () => {
      await assertFails(
        updateDoc(userRef(asUser(ALICE)), { pet: pet({ fullness: 100, happiness: 100 }) }),
      );
    });
  });

  describe('Wardrobe', () => {
    const ref = () => userRef(asUser(ALICE));
    beforeEach(async () => {
      await seed((db) => updateDoc(userRef(db), { pet: pet(), coins: 500 }));
    });
    it('buys one item on a legacy pet, equips and removes it for free', async () => {
      await assertSucceeds(updateDoc(ref(), { 'pet.owned': ['glasses'], coins: 460 }));
      await assertSucceeds(updateDoc(ref(), { 'pet.equipped.face': 'glasses' }));
      await assertFails(updateDoc(ref(), { 'pet.equipped.face': null, coins: 459 }));
      await assertSucceeds(updateDoc(ref(), { 'pet.equipped.face': null }));
      await assertFails(updateDoc(ref(), { 'pet.owned': ['glasses', 'glasses'], coins: 420 }));
      await assertFails(updateDoc(ref(), { 'pet.equipped.neck': 'glasses' }));
    });
    it('checks the price, level, catalogue, ownership and purchase-only changes', async () => {
      await assertFails(updateDoc(ref(), { 'pet.owned': ['glasses'], coins: 461 }));
      await assertFails(updateDoc(ref(), { 'pet.owned': ['fake'], coins: 460 }));
      await assertFails(updateDoc(ref(), { 'pet.owned': ['crown'], coins: 250 }));
      await assertFails(updateDoc(ref(), { 'pet.equipped.face': 'glasses' }));
      await assertFails(
        updateDoc(ref(), { 'pet.owned': ['glasses'], 'pet.equipped.face': 'glasses', coins: 460 }),
      );
      await seed((db) => updateDoc(userRef(db), { level: 15, xp: 1400 }));
      await assertSucceeds(updateDoc(ref(), { 'pet.owned': ['crown'], coins: 250 }));
    });
    it('carries a valid guest outfit over with the capped import', async () => {
      await assertSucceeds(
        updateDoc(ref(), {
          pet: pet({ owned: ['chain'], equipped: { neck: 'chain' } }),
          coins: 1500,
          coinsImportedAt: serverTimestamp(),
        }),
      );
    });
  });

  describe('renaming Pip and the care guide', () => {
    beforeEach(async () => {
      await seed((db) => updateDoc(userRef(db), { pet: pet(), coins: 50 }));
    });

    it('lets the owner rename Pip and keep track of the guide', async () => {
      const ref = userRef(asUser(ALICE));
      await assertSucceeds(updateDoc(ref, { 'pet.name': 'Mochi' }));
      await assertSucceeds(updateDoc(ref, { 'pet.guideSeen': true }));
      await assertSucceeds(updateDoc(ref, { 'pet.hints': ['shop', 'moods'] }));
    });

    it('rejects a name that is empty or too long', async () => {
      const ref = userRef(asUser(ALICE));
      await assertFails(updateDoc(ref, { 'pet.name': '' }));
      await assertFails(updateDoc(ref, { 'pet.name': 'x'.repeat(17) }));
    });

    it('rejects extra fields on Pip', async () => {
      await assertFails(updateDoc(userRef(asUser(ALICE)), { 'pet.superpower': true }));
    });
  });

  describe('collecting quest rewards', () => {
    const claim = (id: string, over: Record<string, unknown> = {}) => ({
      kind: 'daily',
      quest: 'finish-workout',
      period: utcDay(),
      amount: 15,
      createdAt: serverTimestamp(),
      ...over,
    });
    const collect = (id: string, amount: number, over: Record<string, unknown> = {}) => {
      const db = asUser(ALICE);
      const batch = writeBatch(db);
      batch.set(claimRef(db, id), claim(id, { amount, ...over }));
      batch.update(userRef(db), { coins: 20 + amount, lastClaimId: id });
      return batch.commit();
    };

    beforeEach(async () => {
      await seed((db) =>
        updateDoc(userRef(db), { pet: pet(), coins: 20, xp: 60, lastRewardDay: utcDay() }),
      );
    });

    it('pays the claim amount once', async () => {
      await assertSucceeds(collect(`daily-${utcDay()}`, 15));
    });

    it('rejects collecting the same reward twice', async () => {
      await seed((db) =>
        setDoc(claimRef(db, `daily-${utcDay()}`), {
          kind: 'daily',
          quest: 'finish-workout',
          period: utcDay(),
          amount: 15,
          createdAt: Timestamp.now(),
        }),
      );
      await assertFails(collect(`daily-${utcDay()}`, 15));
    });

    it('rejects more than 30 coins a claim', async () => {
      await assertFails(collect(`daily-${utcDay()}`, 31));
    });

    it('rejects coins that do not match the claim', async () => {
      const db = asUser(ALICE);
      const batch = writeBatch(db);
      batch.set(claimRef(db, `daily-${utcDay()}`), claim('x', { amount: 15 }));
      batch.update(userRef(db), { coins: 90, lastClaimId: `daily-${utcDay()}` });
      await assertFails(batch.commit());
    });

    it('rejects a claim with no coins added, or coins with no claim', async () => {
      await assertFails(setDoc(claimRef(asUser(ALICE), `daily-${utcDay()}`), claim('x')));
      await assertFails(
        updateDoc(userRef(asUser(ALICE)), { coins: 35, lastClaimId: `daily-${utcDay()}` }),
      );
    });

    it('rejects a daily reward for a day with no rewarded workout', async () => {
      await assertFails(collect(`daily-${utcDay(-1)}`, 15, { period: utcDay(-1) }));
    });

    it('allows a weekly reward whose id names the week and the quest', async () => {
      await assertSucceeds(
        collect('weekly-20261214-volume', 25, {
          kind: 'weekly',
          quest: 'volume',
          period: 20261214,
        }),
      );
      await assertFails(
        collect('weekly-20261214-other', 25, { kind: 'weekly', quest: 'volume', period: 20261214 }),
      );
    });

    it('is readable and removable only by its owner, and never editable', async () => {
      await seed((db) =>
        setDoc(claimRef(db, 'daily-1'), {
          kind: 'daily',
          quest: 'finish-workout',
          period: 1,
          amount: 15,
          createdAt: Timestamp.now(),
        }),
      );
      await assertSucceeds(getDoc(claimRef(asUser(ALICE), 'daily-1')));
      await assertFails(getDoc(claimRef(asUser(BOB), 'daily-1')));
      await assertFails(updateDoc(claimRef(asUser(ALICE), 'daily-1'), { amount: 30 }));
      await assertFails(deleteDoc(claimRef(asUser(BOB), 'daily-1')));
      await assertSucceeds(deleteDoc(claimRef(asUser(ALICE), 'daily-1')));
    });
  });

  describe('moving Pip over from the guest account', () => {
    it('brings coins and Pip once, when the account says so', async () => {
      const ref = userRef(asUser(ALICE));
      await assertSucceeds(
        updateDoc(ref, {
          pet: pet(),
          coins: 400,
          lastRewardDay: utcDay(-2),
          coinsImportedAt: serverTimestamp(),
        }),
      );
      await assertFails(updateDoc(ref, { coins: 800, coinsImportedAt: serverTimestamp() }));
    });

    it('caps what can be brought over', async () => {
      await assertFails(
        updateDoc(userRef(asUser(ALICE)), { coins: 1500, coinsImportedAt: serverTimestamp() }),
      );
    });
  });
});

describe('users/{uid}/planBackups/{id}', () => {
  const backup = (over: Record<string, unknown> = {}) => ({
    source: 'Push / Pull / Legs',
    days: { mon: { title: 'Push', restDay: false, exercises: [] }, tue: null },
    createdAt: serverTimestamp(),
    ...over,
  });
  const ref = (db: Db, uid: string, id: string) => doc(db, 'users', uid, 'planBackups', id);

  it('lets the owner create, read, list and delete backups', async () => {
    const db = asUser(ALICE);
    await assertSucceeds(setDoc(ref(db, 'alice', 'b1'), backup()));
    await assertSucceeds(getDoc(ref(db, 'alice', 'b1')));
    await assertSucceeds(getDocs(collection(db, 'users', 'alice', 'planBackups')));
    await assertSucceeds(deleteDoc(ref(db, 'alice', 'b1')));
  });

  it('never edits a backup and keeps other users out', async () => {
    await seed((db) => setDoc(ref(db, 'alice', 'b2'), backup({ createdAt: Timestamp.now() })));
    await assertFails(updateDoc(ref(asUser(ALICE), 'alice', 'b2'), { source: 'x' }));
    await assertFails(getDoc(ref(asUser(BOB), 'alice', 'b2')));
    await assertFails(setDoc(ref(asUser(BOB), 'alice', 'b3'), backup()));
    await assertFails(deleteDoc(ref(asUser(BOB), 'alice', 'b2')));
    await assertFails(getDoc(ref(asGuest(), 'alice', 'b2')));
  });

  it.each([
    ['an empty source', { source: '' }],
    ['a source over 60 characters', { source: 'x'.repeat(61) }],
    ['days that are not a map', { days: [] }],
    ['an unknown day', { days: { funday: null } }],
    ['a client-supplied time', { createdAt: Timestamp.fromDate(new Date('2000-01-01')) }],
    ['unknown fields', { pinned: true }],
  ])('rejects %s', async (_label, over) => {
    await assertFails(setDoc(ref(asUser(ALICE), 'alice', 'b9'), backup(over)));
  });

  it('rejects ids that are not plain alphanumerics', async () => {
    await assertFails(setDoc(ref(asUser(ALICE), 'alice', 'bad-id'), backup()));
  });
});

describe('splits', () => {
  const trainingDay = { title: 'Push', restDay: false, exercises: [{ id: 'e1' }] };
  const content = (over: Record<string, unknown> = {}) => ({
    name: 'My Split',
    description: 'Three days',
    visibility: 'public',
    days: { mon: trainingDay },
    ...over,
  });
  const newSplit = (uid: string, username: string, over: Record<string, unknown> = {}) => ({
    ...content(),
    hidden: false,
    authorUid: uid,
    authorUsername: username,
    upvotes: 0,
    downvotes: 0,
    score: 0,
    reportCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...over,
  });
  /** A stored split, bypassing rules. */
  const stored = (over: Record<string, unknown> = {}) => ({
    ...newSplit('alice', 'alice_a'),
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    ...over,
  });
  const splitRef = (db: Db, id: string) => doc(db, 'splits', id);
  const voteRef = (db: Db, id: string, uid: string) => doc(db, 'splits', id, 'votes', uid);
  const reportRef = (db: Db, id: string, uid: string) => doc(db, 'splits', id, 'reports', uid);

  beforeEach(async () => {
    await seed(async (db) => {
      await register(db, ALICE, 'alice_a');
      await register(db, BOB, 'bob_b');
    });
  });

  describe('create', () => {
    it('lets a signed-in user publish a split under their own username', async () => {
      await assertSucceeds(setDoc(splitRef(asUser(ALICE), 's1'), newSplit('alice', 'alice_a')));
    });

    it('lets a user keep a private split', async () => {
      await assertSucceeds(
        setDoc(
          splitRef(asUser(ALICE), 's1'),
          newSplit('alice', 'alice_a', { visibility: 'private' }),
        ),
      );
    });

    it("rejects guests, other authors and someone else's username", async () => {
      await assertFails(setDoc(splitRef(asGuest(), 's1'), newSplit('alice', 'alice_a')));
      await assertFails(setDoc(splitRef(asUser(BOB), 's1'), newSplit('alice', 'alice_a')));
      await assertFails(setDoc(splitRef(asUser(BOB), 's1'), newSplit('bob', 'alice_a')));
    });

    it.each([
      ['a name under 3 characters', { name: 'ab' }],
      ['a name over 40 characters', { name: 'x'.repeat(41) }],
      ['a description over 300 characters', { description: 'x'.repeat(301) }],
      ['an unknown visibility', { visibility: 'friends' }],
      ['no days', { days: {} }],
      ['days that are not a map', { days: [] }],
      ['an unknown day', { days: { funday: trainingDay } }],
      ['pre-set upvotes', { upvotes: 50, score: 50 }],
      ['pre-set downvotes', { downvotes: 1, score: -1 }],
      ['a pre-set score', { score: 10 }],
      ['pre-set reports', { reportCount: 1 }],
      ['a pre-hidden flag', { hidden: true }],
      ['a client-supplied created time', { createdAt: Timestamp.fromDate(new Date('2000-01-01')) }],
      ['unknown fields', { featured: true }],
    ])('rejects %s', async (_label, over) => {
      await assertFails(setDoc(splitRef(asUser(ALICE), 's1'), newSplit('alice', 'alice_a', over)));
    });

    it('rejects ids that are not plain alphanumerics', async () => {
      await assertFails(setDoc(splitRef(asUser(ALICE), 'bad-id'), newSplit('alice', 'alice_a')));
    });
  });

  describe('read', () => {
    beforeEach(async () => {
      await seed(async (db) => {
        await setDoc(splitRef(db, 'pub'), stored());
        await setDoc(splitRef(db, 'priv'), stored({ visibility: 'private' }));
        await setDoc(splitRef(db, 'hid'), stored({ hidden: true, reportCount: 5 }));
      });
    });

    it('shows public, visible splits to any signed-in user but not to guests', async () => {
      await assertSucceeds(getDoc(splitRef(asUser(BOB), 'pub')));
      await assertFails(getDoc(splitRef(asGuest(), 'pub')));
    });

    it('keeps private and hidden splits to their author', async () => {
      await assertFails(getDoc(splitRef(asUser(BOB), 'priv')));
      await assertFails(getDoc(splitRef(asUser(BOB), 'hid')));
      await assertSucceeds(getDoc(splitRef(asUser(ALICE), 'priv')));
      await assertSucceeds(getDoc(splitRef(asUser(ALICE), 'hid')));
    });

    it('allows the community and "my splits" queries, but not an unfiltered list', async () => {
      const community = query(
        collection(asUser(BOB), 'splits'),
        where('visibility', '==', 'public'),
        where('hidden', '==', false),
      );
      await assertSucceeds(getDocs(community));
      const mine = query(collection(asUser(ALICE), 'splits'), where('authorUid', '==', 'alice'));
      await assertSucceeds(getDocs(mine));
      await assertFails(getDocs(collection(asUser(BOB), 'splits')));
    });
  });

  describe('author edits and deletes', () => {
    beforeEach(async () => {
      await seed((db) =>
        setDoc(splitRef(db, 's1'), stored({ upvotes: 3, score: 3, reportCount: 2, hidden: true })),
      );
    });

    it('lets the author edit the content', async () => {
      await assertSucceeds(
        updateDoc(splitRef(asUser(ALICE), 's1'), {
          name: 'Renamed',
          description: 'New text',
          visibility: 'private',
          days: { mon: trainingDay, wed: trainingDay },
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it.each([
      ['raise the score', { score: 99, upvotes: 99 }],
      ['reset the reports', { reportCount: 0 }],
      ['unhide the split', { hidden: false }],
      ['change the author', { authorUid: 'bob' }],
      ['change the author name', { authorUsername: 'someone' }],
    ])('does not let the author %s', async (_label, over) => {
      await assertFails(
        updateDoc(splitRef(asUser(ALICE), 's1'), { ...over, updatedAt: serverTimestamp() }),
      );
    });

    it('lets a renamed author refresh the name on their split to their current one', async () => {
      await seed((db) => updateDoc(doc(db, 'users', 'alice'), { username: 'alice_new' }));
      await assertSucceeds(
        updateDoc(splitRef(asUser(ALICE), 's1'), {
          authorUsername: 'alice_new',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('does not let the author show a username that is not theirs', async () => {
      await assertFails(
        updateDoc(splitRef(asUser(ALICE), 's1'), {
          authorUsername: 'bob_b',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    it('rejects an invalid edit and a client-supplied updated time', async () => {
      await assertFails(
        updateDoc(splitRef(asUser(ALICE), 's1'), { name: 'ab', updatedAt: serverTimestamp() }),
      );
      await assertFails(
        updateDoc(splitRef(asUser(ALICE), 's1'), {
          updatedAt: Timestamp.fromDate(new Date('2001-01-01')),
        }),
      );
    });

    it('lets only the author delete', async () => {
      await assertFails(deleteDoc(splitRef(asUser(BOB), 's1')));
      await assertSucceeds(deleteDoc(splitRef(asUser(ALICE), 's1')));
    });

    it('keeps other users from editing', async () => {
      await assertFails(
        updateDoc(splitRef(asUser(BOB), 's1'), { name: 'Hijacked', updatedAt: serverTimestamp() }),
      );
    });
  });

  describe('voting', () => {
    beforeEach(async () => {
      await seed((db) =>
        setDoc(splitRef(db, 's1'), stored({ upvotes: 4, downvotes: 1, score: 3 })),
      );
    });

    /** Mirrors the app: the vote doc and the counters change in one batch. */
    const castVote = (db: Db, uid: string, value: 1 | -1 | 0, counts: Record<string, number>) => {
      const batch = writeBatch(db);
      if (value === 0) batch.delete(voteRef(db, 's1', uid));
      else batch.set(voteRef(db, 's1', uid), { value });
      batch.update(splitRef(db, 's1'), counts);
      return batch.commit();
    };

    it('lets a user upvote, with the counters moving by one', async () => {
      await assertSucceeds(castVote(asUser(BOB), 'bob', 1, { upvotes: 5, score: 4 }));
    });

    it('lets a user downvote', async () => {
      await assertSucceeds(castVote(asUser(BOB), 'bob', -1, { downvotes: 2, score: 2 }));
    });

    it('lets a user flip and clear a vote', async () => {
      await seed(async (db) => {
        await setDoc(voteRef(db, 's1', 'bob'), { value: 1 });
      });
      await assertSucceeds(
        castVote(asUser(BOB), 'bob', -1, { upvotes: 3, downvotes: 2, score: 1 }),
      );
    });

    it('lets a user clear a vote', async () => {
      await seed(async (db) => {
        await setDoc(voteRef(db, 's1', 'bob'), { value: 1 });
      });
      await assertSucceeds(castVote(asUser(BOB), 'bob', 0, { upvotes: 3, score: 2 }));
    });

    it('works inside a transaction, as the app does it', async () => {
      const db = asUser(BOB);
      await assertSucceeds(
        runTransaction(db, async (tx) => {
          const snap = await tx.get(splitRef(db, 's1'));
          const data = snap.data() as { upvotes: number; score: number };
          tx.set(voteRef(db, 's1', 'bob'), { value: 1 });
          tx.update(splitRef(db, 's1'), { upvotes: data.upvotes + 1, score: data.score + 1 });
        }),
      );
    });

    it.each([
      ['a jump of more than one', { upvotes: 9, score: 8 }],
      ['a score that does not match', { upvotes: 5, score: 9 }],
      ['counters that move the wrong way', { downvotes: 2, score: 2 }],
    ])('rejects %s', async (_label, counts) => {
      await assertFails(castVote(asUser(BOB), 'bob', 1, counts));
    });

    it('rejects a counter change with no vote doc', async () => {
      await assertFails(updateDoc(splitRef(asUser(BOB), 's1'), { upvotes: 5, score: 4 }));
    });

    it('rejects a vote doc with no counter change', async () => {
      await assertFails(setDoc(voteRef(asUser(BOB), 's1', 'bob'), { value: 1 }));
    });

    it('rejects a vote doc rewritten without touching the counters, which would allow double voting', async () => {
      await seed(async (db) => {
        await setDoc(voteRef(db, 's1', 'bob'), { value: 1 });
      });
      await assertFails(deleteDoc(voteRef(asUser(BOB), 's1', 'bob')));
      await assertFails(setDoc(voteRef(asUser(BOB), 's1', 'bob'), { value: -1 }));
    });

    it('rejects vote values other than 1 and -1', async () => {
      await assertFails(castVote(asUser(BOB), 'bob', 5 as 1, { upvotes: 9, score: 8 }));
    });

    it('does not let a user vote for someone else', async () => {
      const db = asUser(BOB);
      const batch = writeBatch(db);
      batch.set(voteRef(db, 's1', 'alice'), { value: 1 });
      batch.update(splitRef(db, 's1'), { upvotes: 5, score: 4 });
      await assertFails(batch.commit());
    });

    it('does not let an author vote on their own split', async () => {
      await assertFails(castVote(asUser(ALICE), 'alice', 1, { upvotes: 5, score: 4 }));
    });

    it('does not allow voting on private or hidden splits', async () => {
      await seed(async (db) => {
        await setDoc(splitRef(db, 'p'), stored({ visibility: 'private' }));
        await setDoc(splitRef(db, 'h'), stored({ hidden: true, reportCount: 5 }));
      });
      for (const id of ['p', 'h']) {
        const db = asUser(BOB);
        const batch = writeBatch(db);
        batch.set(voteRef(db, id, 'bob'), { value: 1 });
        batch.update(splitRef(db, id), { upvotes: 1, score: 1 });
        await assertFails(batch.commit());
      }
    });

    it('only lets a voter read their own vote', async () => {
      await seed((db) => setDoc(voteRef(db, 's1', 'bob'), { value: 1 }));
      await assertSucceeds(getDoc(voteRef(asUser(BOB), 's1', 'bob')));
      await assertFails(getDoc(voteRef(asUser(ALICE), 's1', 'bob')));
      await assertFails(getDocs(collection(asUser(BOB), 'splits', 's1', 'votes')));
    });
  });

  describe('reporting', () => {
    beforeEach(async () => {
      await seed((db) => setDoc(splitRef(db, 's1'), stored({ reportCount: 2 })));
    });

    const report = (db: Db, uid: string, counts: Record<string, unknown>, over = {}) => {
      const batch = writeBatch(db);
      batch.set(reportRef(db, 's1', uid), {
        reason: 'spam',
        createdAt: serverTimestamp(),
        ...over,
      });
      batch.update(splitRef(db, 's1'), counts);
      return batch.commit();
    };

    it('lets a user report once, bumping the counter', async () => {
      await assertSucceeds(report(asUser(BOB), 'bob', { reportCount: 3 }));
    });

    it('accepts optional details up to 200 characters', async () => {
      await assertSucceeds(
        report(asUser(BOB), 'bob', { reportCount: 3 }, { details: 'x'.repeat(200) }),
      );
    });

    it('hides the split on the fifth report', async () => {
      await seed((db) => setDoc(splitRef(db, 's1'), stored({ reportCount: 4 })));
      await assertSucceeds(report(asUser(BOB), 'bob', { reportCount: 5, hidden: true }));
    });

    it('requires the hidden flag to match the threshold', async () => {
      await assertFails(report(asUser(BOB), 'bob', { reportCount: 3, hidden: true }));
      await seed((db) => setDoc(splitRef(db, 's1'), stored({ reportCount: 4 })));
      await assertFails(report(asUser(BOB), 'bob', { reportCount: 5, hidden: false }));
    });

    it('does not let the same user report twice', async () => {
      await seed((db) =>
        setDoc(reportRef(db, 's1', 'bob'), { reason: 'spam', createdAt: Timestamp.now() }),
      );
      await assertFails(report(asUser(BOB), 'bob', { reportCount: 3 }));
    });

    it.each([
      ['a jump of more than one', { reportCount: 9 }],
      ['no increase', { reportCount: 2 }],
      ['a decrease', { reportCount: 1 }],
    ])('rejects %s', async (_label, counts) => {
      await assertFails(report(asUser(BOB), 'bob', counts));
    });

    it('rejects a counter bump with no report doc, and a report doc with no counter bump', async () => {
      await assertFails(updateDoc(splitRef(asUser(BOB), 's1'), { reportCount: 3 }));
      await assertFails(
        setDoc(reportRef(asUser(BOB), 's1', 'bob'), {
          reason: 'spam',
          createdAt: serverTimestamp(),
        }),
      );
    });

    it('rejects an unknown reason, oversize details and a client-supplied time', async () => {
      await assertFails(report(asUser(BOB), 'bob', { reportCount: 3 }, { reason: 'dislike' }));
      await assertFails(
        report(asUser(BOB), 'bob', { reportCount: 3 }, { details: 'x'.repeat(201) }),
      );
      await assertFails(
        report(
          asUser(BOB),
          'bob',
          { reportCount: 3 },
          { createdAt: Timestamp.fromDate(new Date('2000-01-01')) },
        ),
      );
    });

    it('does not let an author report their own split, or a guest report at all', async () => {
      await assertFails(report(asUser(ALICE), 'alice', { reportCount: 3 }));
      await assertFails(report(asGuest(), 'x', { reportCount: 3 }));
    });

    it('keeps reports write-once and hides them from everyone but the reporter', async () => {
      await seed((db) =>
        setDoc(reportRef(db, 's1', 'bob'), { reason: 'spam', createdAt: Timestamp.now() }),
      );
      await assertSucceeds(getDoc(reportRef(asUser(BOB), 's1', 'bob')));
      await assertFails(getDoc(reportRef(asUser(ALICE), 's1', 'bob')));
      await assertFails(getDocs(collection(asUser(ALICE), 'splits', 's1', 'reports')));
      await assertFails(updateDoc(reportRef(asUser(BOB), 's1', 'bob'), { reason: 'other' }));
      await assertFails(deleteDoc(reportRef(asUser(BOB), 's1', 'bob')));
    });
  });
});
