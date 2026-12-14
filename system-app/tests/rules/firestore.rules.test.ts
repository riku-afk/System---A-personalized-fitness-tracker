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
    await assertFails(getDoc(doc(asUser(ALICE), 'splits', 'x')));
    await assertFails(setDoc(doc(asUser(ALICE), 'splits', 'x'), { name: 'x' }));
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

    it('lets the owner update settings and progress', async () => {
      await assertSucceeds(
        updateDoc(doc(asUser(ALICE), 'users', 'alice'), {
          'settings.theme': 'dark',
          xp: 40,
          streak: { current: 1, best: 1, lastWorkoutDate: '2026-12-14' },
        }),
      );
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
      setDoc(sessionDoc(db, 'alice', 's3'), { ...session(), endedAt: Timestamp.fromDate(new Date()) }),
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
    ['self-awarded XP', { xpEarned: 500 }],
    ['a client-supplied end time', { endedAt: Timestamp.fromDate(new Date('2000-01-01')) }],
    ['a start time in the future', { startedAt: Timestamp.fromDate(new Date(Date.now() + 3_600_000)) }],
    ['a start time that is not a timestamp', { startedAt: 'now' }],
    ['unknown fields', { isPublic: true }],
  ])('rejects %s', async (_label, over) => {
    await assertFails(setDoc(sessionDoc(asUser(ALICE), 'alice', 's9'), session(over)));
  });

  it('rejects a workout with a missing field', async () => {
    const { totalSets: _omit, ...withoutSets } = session();
    await assertFails(setDoc(sessionDoc(asUser(ALICE), 'alice', 's10'), withoutSets));
  });
});
