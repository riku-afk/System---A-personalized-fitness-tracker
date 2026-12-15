import type { Session } from '@/features/sessions/logic';

import { useSessionsStore } from './sessions';

const session = (id: string, startedAt: number): Session => ({
  id,
  title: id,
  dayOfWeek: 'mon',
  startedAt,
  endedAt: startedAt + 1_000,
  totalVolume: 0,
  totalSets: 1,
  xpEarned: 0,
  exercises: [],
});

beforeEach(() => useSessionsStore.getState().reset());

describe('sessions store: workouts waiting to sync', () => {
  it('shows a waiting workout in history, newest first', () => {
    useSessionsStore.getState().setSessions([session('old', 100)]);
    useSessionsStore.getState().addPending(session('waiting', 500));
    expect(useSessionsStore.getState().sessions.map((s) => s.id)).toEqual(['waiting', 'old']);
    expect(Object.keys(useSessionsStore.getState().pending)).toEqual(['waiting']);
  });

  it('keeps it there when the server sends a snapshot that does not have it yet', () => {
    useSessionsStore.getState().addPending(session('waiting', 500));
    useSessionsStore.getState().setSessions([session('old', 100)]);
    expect(useSessionsStore.getState().sessions.map((s) => s.id)).toEqual(['waiting', 'old']);
  });

  it('stops treating it as waiting once a snapshot has it', () => {
    useSessionsStore.getState().addPending(session('w', 500));
    useSessionsStore.getState().setSessions([session('w', 500), session('old', 100)]);
    expect(useSessionsStore.getState().pending).toEqual({});
    expect(useSessionsStore.getState().sessions.map((s) => s.id)).toEqual(['w', 'old']);
  });

  it('stops treating it as waiting once it is saved', () => {
    useSessionsStore.getState().addPending(session('w', 500));
    useSessionsStore.getState().upsert({ ...session('w', 500), xpEarned: 60 });
    expect(useSessionsStore.getState().pending).toEqual({});
    expect(useSessionsStore.getState().sessions).toHaveLength(1);
    expect(useSessionsStore.getState().sessions[0].xpEarned).toBe(60);
  });

  it('removes a waiting workout that is deleted before it syncs', () => {
    useSessionsStore.getState().addPending(session('w', 500));
    useSessionsStore.getState().dropPending('w');
    expect(useSessionsStore.getState().sessions).toEqual([]);
    expect(useSessionsStore.getState().pending).toEqual({});
  });

  it('forgets waiting workouts on reset (the outbox brings them back at next login)', () => {
    useSessionsStore.getState().addPending(session('w', 500));
    useSessionsStore.getState().reset();
    expect(useSessionsStore.getState().pending).toEqual({});
  });
});
