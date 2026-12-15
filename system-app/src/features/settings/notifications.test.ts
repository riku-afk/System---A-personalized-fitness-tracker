import { Platform } from 'react-native';

import {
  REMINDER_CHANNEL_ID,
  remindersSupported,
  requestReminderPermission,
  resetNotificationsForTests,
  scheduleReminders,
  syncReminders,
} from './notifications';
import type { Reminder } from './reminders';

const mockNotifications = {
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { WEEKLY: 'weekly' },
};
jest.mock('expo-notifications', () => mockNotifications);

const reminder = (day: Reminder['day'], weekday: number): Reminder => ({
  day,
  weekday,
  hour: 18,
  minute: 30,
  title: 'Time to train',
  body: 'Today: Push',
});

const setPlatform = (os: string) => {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
};

beforeEach(() => {
  jest.clearAllMocks();
  resetNotificationsForTests();
  setPlatform('android');
  mockNotifications.getPermissionsAsync.mockResolvedValue({ granted: true });
  mockNotifications.requestPermissionsAsync.mockResolvedValue({ granted: true });
});

describe('requestReminderPermission', () => {
  it('creates the Android channel, then reports granted when already allowed', async () => {
    await expect(requestReminderPermission()).resolves.toBe('granted');
    expect(mockNotifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      REMINDER_CHANNEL_ID,
      expect.objectContaining({ name: 'Workout reminders' }),
    );
    expect(mockNotifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('asks the user when not yet allowed', async () => {
    mockNotifications.getPermissionsAsync.mockResolvedValue({ granted: false });
    await expect(requestReminderPermission()).resolves.toBe('granted');
    expect(mockNotifications.requestPermissionsAsync).toHaveBeenCalled();
  });

  it('reports denied when the user says no', async () => {
    mockNotifications.getPermissionsAsync.mockResolvedValue({ granted: false });
    mockNotifications.requestPermissionsAsync.mockResolvedValue({ granted: false });
    await expect(requestReminderPermission()).resolves.toBe('denied');
  });

  it('reports unavailable on web without touching the module', async () => {
    setPlatform('web');
    await expect(requestReminderPermission()).resolves.toBe('unavailable');
    await expect(remindersSupported()).resolves.toBe(false);
    expect(mockNotifications.getPermissionsAsync).not.toHaveBeenCalled();
  });

  it('reports unavailable rather than throwing when the native call fails', async () => {
    mockNotifications.getPermissionsAsync.mockRejectedValue(new Error('no native module'));
    await expect(requestReminderPermission()).resolves.toBe('unavailable');
  });
});

describe('scheduleReminders', () => {
  it('replaces everything with one weekly trigger per reminder', async () => {
    await scheduleReminders([reminder('mon', 2), reminder('fri', 6)]);

    expect(mockNotifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(mockNotifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    expect(mockNotifications.scheduleNotificationAsync).toHaveBeenCalledWith({
      content: { title: 'Time to train', body: 'Today: Push' },
      trigger: {
        type: 'weekly',
        weekday: 2,
        hour: 18,
        minute: 30,
        channelId: REMINDER_CHANNEL_ID,
      },
    });
  });
});

describe('syncReminders', () => {
  it('cancels everything when reminders are off', async () => {
    await syncReminders(null);
    expect(mockNotifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('schedules when permission is granted', async () => {
    await syncReminders([reminder('mon', 2)]);
    expect(mockNotifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });

  it('schedules nothing, and clears old reminders, when permission was revoked', async () => {
    mockNotifications.getPermissionsAsync.mockResolvedValue({ granted: false });
    await syncReminders([reminder('mon', 2)]);
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(mockNotifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
  });

  it('runs overlapping calls one after another so reminders are never duplicated', async () => {
    const order: string[] = [];
    mockNotifications.cancelAllScheduledNotificationsAsync.mockImplementation(async () => {
      order.push('cancel');
      await Promise.resolve();
    });
    mockNotifications.scheduleNotificationAsync.mockImplementation(async () => {
      order.push('schedule');
    });

    await Promise.all([syncReminders([reminder('mon', 2)]), syncReminders([reminder('tue', 3)])]);

    expect(order).toEqual(['cancel', 'schedule', 'cancel', 'schedule']);
  });

  it('never throws when scheduling fails', async () => {
    mockNotifications.scheduleNotificationAsync.mockRejectedValue(new Error('boom'));
    await expect(syncReminders([reminder('mon', 2)])).resolves.toBeUndefined();
  });

  it('does nothing on web', async () => {
    setPlatform('web');
    await syncReminders([reminder('mon', 2)]);
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
