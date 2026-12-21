import { Platform } from 'react-native';

import type { WorkoutView } from './model';

const mockNotifee = {
  requestPermission: jest.fn(),
  createChannel: jest.fn(async () => 'ok'),
  displayNotification: jest.fn(async () => 'id'),
  createTriggerNotification: jest.fn(async () => 'id'),
  cancelNotification: jest.fn(async () => undefined),
  cancelDisplayedNotification: jest.fn(async () => undefined),
  cancelTriggerNotification: jest.fn(async () => undefined),
  onBackgroundEvent: jest.fn((_handler: unknown) => undefined),
  onForegroundEvent: jest.fn((_handler: unknown) => jest.fn()),
};

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: mockNotifee,
  AndroidImportance: { LOW: 2, HIGH: 4 },
  AuthorizationStatus: { DENIED: 0, AUTHORIZED: 1 },
  AlarmType: { SET_AND_ALLOW_WHILE_IDLE: 1 },
  TriggerType: { TIMESTAMP: 0 },
  EventType: { PRESS: 1, ACTION_PRESS: 2 },
}));

const view: WorkoutView = {
  title: 'Bench Press',
  body: 'Set 1 of 2 · 8 reps',
  startedAt: 1000,
  canComplete: true,
};

/** Loads the driver fresh, with the platform set, since it remembers whether the library loaded. */
function load(os: 'android' | 'ios') {
  jest.resetModules();
  Platform.OS = os;
  // A fresh copy each time, which an import statement cannot give.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('./notifyKitDriver') as typeof import('./notifyKitDriver');
}

beforeEach(() => jest.clearAllMocks());
afterAll(() => {
  Platform.OS = 'ios';
});

describe('notify-kit driver', () => {
  it('is supported on Android builds only', () => {
    expect(load('android').createNotifyKitDriver().isSupported()).toBe(true);
    expect(load('ios').createNotifyKitDriver().isSupported()).toBe(false);
    expect(load('ios').nativeNotificationsAvailable()).toBe(false);
  });

  it('does nothing where it is unsupported', async () => {
    const driver = load('ios').createNotifyKitDriver();
    await driver.showWorkout(view);
    expect(await driver.requestPermission()).toBe(false);
    expect(mockNotifee.displayNotification).not.toHaveBeenCalled();
  });

  it('maps the permission answer', async () => {
    const driver = load('android').createNotifyKitDriver();
    mockNotifee.requestPermission.mockResolvedValueOnce({ authorizationStatus: 1 });
    expect(await driver.requestPermission()).toBe(true);
    mockNotifee.requestPermission.mockResolvedValueOnce({ authorizationStatus: 0 });
    expect(await driver.requestPermission()).toBe(false);
  });

  it('shows the workout as an ongoing notification with a Complete set button', async () => {
    const driver = load('android').createNotifyKitDriver();
    await driver.showWorkout(view);

    expect(mockNotifee.createChannel).toHaveBeenCalledTimes(2);
    expect(mockNotifee.displayNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'workout',
        title: 'Bench Press',
        body: 'Set 1 of 2 · 8 reps',
        android: expect.objectContaining({
          ongoing: true,
          showChronometer: true,
          timestamp: 1000,
          actions: [{ title: 'Complete set', pressAction: { id: 'complete-set' } }],
        }),
      }),
    );
  });

  it('leaves out the button when there is nothing to complete', async () => {
    const driver = load('android').createNotifyKitDriver();
    await driver.showWorkout({ ...view, canComplete: false });
    const call = mockNotifee.displayNotification.mock.calls[0] as unknown as [
      { android: { actions: unknown[] } },
    ];
    expect(call[0].android.actions).toEqual([]);
  });

  it('counts the rest down, removes it when it ends, and schedules the buzz', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(10_000);
    const driver = load('android').createNotifyKitDriver();
    await driver.showRest({ title: 'Rest', body: 'Next: set 2 · Bench Press', endsAt: 70_000 });

    expect(mockNotifee.displayNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'rest',
        android: expect.objectContaining({
          showChronometer: true,
          chronometerDirection: 'down',
          timestamp: 70_000,
          timeoutAfter: 60_000,
          actions: [{ title: 'Skip rest', pressAction: { id: 'skip-rest' } }],
        }),
      }),
    );
    expect(mockNotifee.createTriggerNotification).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'rest-over', title: 'Rest over' }),
      expect.objectContaining({ timestamp: 70_000 }),
    );
    jest.restoreAllMocks();
  });

  it('cancelling the rest keeps an alert that already fired', async () => {
    const driver = load('android').createNotifyKitDriver();
    await driver.cancelRest();
    expect(mockNotifee.cancelDisplayedNotification).toHaveBeenCalledWith('rest');
    expect(mockNotifee.cancelTriggerNotification).toHaveBeenCalledWith('rest-over');
    expect(mockNotifee.cancelNotification).not.toHaveBeenCalled();
  });

  it('cancelling everything clears all three notifications', async () => {
    const driver = load('android').createNotifyKitDriver();
    await driver.cancelAll();
    expect(mockNotifee.cancelNotification.mock.calls.map((c) => (c as unknown[])[0])).toEqual([
      'workout',
      'rest',
      'rest-over',
    ]);
  });

  it('passes only our own button presses on, from the background and the foreground', async () => {
    const mod = load('android');
    const handler = jest.fn(async () => undefined);
    mod.registerBackgroundActions(handler);
    mod.listenForegroundActions(handler);
    const background = mockNotifee.onBackgroundEvent.mock.calls[0][0] as (
      e: unknown,
    ) => Promise<void>;
    const foreground = mockNotifee.onForegroundEvent.mock.calls[0][0] as (e: unknown) => void;

    await background({ type: 2, detail: { pressAction: { id: 'complete-set' } } });
    await background({ type: 2, detail: { pressAction: { id: 'something-else' } } });
    await background({ type: 1, detail: { pressAction: { id: 'complete-set' } } });
    foreground({ type: 2, detail: { pressAction: { id: 'skip-rest' } } });

    expect(handler.mock.calls).toEqual([['complete-set'], ['skip-rest']]);
  });
});
