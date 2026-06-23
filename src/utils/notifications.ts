import * as Notifications from 'expo-notifications';
import dayjs from 'dayjs';
import { getSetting, Debt } from '../database/database';

// Tampilkan notifikasi saat app sedang dibuka.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const DAILY_ID = 'daily-reminder';
const DEBT_REMINDER_HOUR = 9;

export const ensureNotificationPermission = async (): Promise<boolean> => {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
};

// ─── Pengingat harian ────────────────────────────────────────────
export const scheduleDailyReminder = async (hour: number, minute: number) => {
  await Notifications.cancelScheduledNotificationAsync(DAILY_ID).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_ID,
    content: {
      title: '💰 My Wallet',
      body: 'Jangan lupa catat pengeluaran hari ini!',
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
};

export const cancelDailyReminder = async () => {
  await Notifications.cancelScheduledNotificationAsync(DAILY_ID).catch(() => {});
};

// ─── Pengingat jatuh tempo utang/piutang ─────────────────────────
// Notifikasi utang diberi data.type = 'debt' agar bisa disinkronkan ulang.
export const syncDebtReminders = async (debts: Debt[]) => {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter(n => (n.content.data as any)?.type === 'debt')
      .map(n => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {})),
  );

  const enabled = (await getSetting('debt_reminder_enabled')) === '1';
  if (!enabled) return;
  if (!(await ensureNotificationPermission())) return;

  for (const d of debts) {
    if (d.is_paid || !d.due_date) continue;
    const due = dayjs(d.due_date).hour(DEBT_REMINDER_HOUR).minute(0).second(0);
    if (due.isBefore(dayjs())) continue; // lewati yang sudah lewat

    await Notifications.scheduleNotificationAsync({
      content: {
        title: d.type === 'utang' ? '📅 Utang jatuh tempo' : '📅 Piutang jatuh tempo',
        body: d.type === 'utang'
          ? `Utang ke ${d.person_name} jatuh tempo hari ini.`
          : `Piutang dari ${d.person_name} jatuh tempo hari ini.`,
        sound: true,
        data: { type: 'debt', debtId: d.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: due.toDate(),
      },
    });
  }
};
