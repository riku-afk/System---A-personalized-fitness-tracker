import { createLiveNotificationController, type LiveNotificationDriver } from './controller';
import { pushSession } from './fixtures';
import { completeNextSet } from './model';

type FakeDriver = Record<keyof LiveNotificationDriver, jest.Mock>;

function fakeDriver(overrides: Partial<FakeDriver> = {}) {
  const driver: FakeDriver = {
    isSupported: jest.fn(() => true),
    requestPermission: jest.fn(async () => true),
    showWorkout: jest.fn(async () => undefined),
    showRest: jest.fn(async () => undefined),
    cancelRest: jest.fn(async () => undefined),
    cancelAll: jest.fn(async () => undefined),
    ...overrides,
  };
  return driver;
}

describe('live notification controller', () => {
  it('asks for permission once per workout, then shows the workout notification', async () => {
    const driver = fakeDriver();
    const controller = createLiveNotificationController(driver);
    const session = pushSession();

    await controller.sync(session, true, 2000);
    await controller.sync(session, true, 2000);

    expect(driver.requestPermission).toHaveBeenCalledTimes(1);
    expect(driver.showWorkout).toHaveBeenCalledTimes(1);
    expect(driver.showWorkout).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Bench Press', canComplete: true }),
    );
    expect(driver.showRest).not.toHaveBeenCalled();
  });

  it('shows the countdown when a set is ticked, and updates the workout notification', async () => {
    const driver = fakeDriver();
    const controller = createLiveNotificationController(driver);
    const session = pushSession();
    await controller.sync(session, true, 2000);

    await controller.sync(completeNextSet(session, 3000, 60), true, 3000);

    expect(driver.showWorkout).toHaveBeenLastCalledWith(
      expect.objectContaining({ body: 'Set 2 of 2 · 8 reps' }),
    );
    expect(driver.showRest).toHaveBeenCalledWith(expect.objectContaining({ endsAt: 63_000 }));
  });

  it('removes the countdown when the rest is skipped', async () => {
    const driver = fakeDriver();
    const controller = createLiveNotificationController(driver);
    const resting = completeNextSet(pushSession(), 3000, 60);
    await controller.sync(resting, true, 3000);

    await controller.sync({ ...resting, restEndsAt: null }, true, 4000);

    expect(driver.cancelRest).toHaveBeenCalledTimes(1);
  });

  it('does not post the same rest twice', async () => {
    const driver = fakeDriver();
    const controller = createLiveNotificationController(driver);
    const resting = completeNextSet(pushSession(), 3000, 60);
    await controller.sync(resting, true, 3000);
    await controller.sync({ ...resting }, true, 4000);
    expect(driver.showRest).toHaveBeenCalledTimes(1);
  });

  it('removes everything when the workout ends, and only once', async () => {
    const driver = fakeDriver();
    const controller = createLiveNotificationController(driver);
    await controller.sync(pushSession(), true, 2000);

    await controller.sync(null, true, 3000);
    await controller.sync(null, true, 3000);

    expect(driver.cancelAll).toHaveBeenCalledTimes(1);
  });

  it('removes everything when the setting is turned off, and brings it back when on', async () => {
    const driver = fakeDriver();
    const controller = createLiveNotificationController(driver);
    const session = pushSession();
    await controller.sync(session, true, 2000);
    await controller.sync(session, false, 2000);
    expect(driver.cancelAll).toHaveBeenCalledTimes(1);

    await controller.sync(session, true, 2000);
    expect(driver.showWorkout).toHaveBeenCalledTimes(2);
  });

  it('shows nothing when the permission is refused, and does not ask again', async () => {
    const driver = fakeDriver({ requestPermission: jest.fn(async () => false) });
    const controller = createLiveNotificationController(driver);
    const session = pushSession();

    await controller.sync(session, true, 2000);
    await controller.sync(completeNextSet(session, 3000), true, 3000);

    expect(driver.requestPermission).toHaveBeenCalledTimes(1);
    expect(driver.showWorkout).not.toHaveBeenCalled();
  });

  it('does nothing where the feature is unsupported', async () => {
    const driver = fakeDriver({ isSupported: jest.fn(() => false) });
    const controller = createLiveNotificationController(driver);
    await controller.sync(pushSession(), true, 2000);
    await controller.sync(null, true, 2000);
    expect(driver.requestPermission).not.toHaveBeenCalled();
    expect(driver.cancelAll).not.toHaveBeenCalled();
  });

  it('keeps going after the native side fails once', async () => {
    const driver = fakeDriver({
      showWorkout: jest.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(undefined),
    });
    const controller = createLiveNotificationController(driver);
    const session = pushSession();
    await controller.sync(session, true, 2000);
    await controller.sync(completeNextSet(session, 3000), true, 3000);
    expect(driver.showWorkout).toHaveBeenCalledTimes(2);
  });
});
