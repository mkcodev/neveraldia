import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { db } from '@/db/client';
import { listInventory } from '@/db/repositories/inventory';
import { getAdvanceDays } from '@/db/repositories/settings';
import { t } from '@/i18n/es';
import { toDateString } from '@/lib/dates';
import { planNotifications, type PlannedNotification } from '@/lib/notification-plan';

const CHANNEL_ID = 'expiry';
const NOTIFY_HOUR = 9;

/** Foreground notifications are shown by default in SDK 58; be explicit about it. */
export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: t.notifications.channel,
      importance: AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

function content(n: PlannedNotification) {
  const body =
    n.freezeNames.length > 0
      ? `${t.notifications.body(n.names)} ${t.notifications.freeze(n.freezeNames)}`
      : t.notifications.body(n.names);
  return { title: t.notifications.title, body };
}

/**
 * Cancels and re-creates every expiry notification from the current stock.
 * Call it whenever batches or the advance setting change. Never throws.
 */
export async function rescheduleExpiryNotifications(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!(await ensurePermission())) return;
    const now = new Date();
    const items = listInventory(db)
      .filter((e) => e.batch.expiresAt)
      .map((e) => ({
        name: e.product.name,
        expiresAt: e.batch.expiresAt as string,
        freezable: e.product.freezable,
        zone: e.batch.zone,
      }));
    const plan = planNotifications(items, {
      today: toDateString(now),
      hour: NOTIFY_HOUR,
      nowHour: now.getHours(),
      advanceDays: getAdvanceDays(db),
    });
    for (const n of plan) {
      const [y, m, d] = n.date.split('-').map(Number);
      await Notifications.scheduleNotificationAsync({
        content: content(n),
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(y, m - 1, d, n.hour, 0, 0),
          channelId: CHANNEL_ID,
        },
      });
    }
  } catch {
    // Notifications are best effort: stock must keep working if scheduling fails.
  }
}
