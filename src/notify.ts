import * as Notifications from 'expo-notifications';
import { reminders, type Quote } from './logic';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function allowReminders() {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted;
}

let running: Promise<void> = Promise.resolve();
/** Rebuilds every reminder from the quotes, so a changed date or a sold job never leaves an old one behind. */
export function syncReminders(quotes: Quote[], on: boolean, hour: number) {
  running = running.catch(() => {}).then(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!on || !(await Notifications.getPermissionsAsync()).granted) return;
    for (const r of reminders(quotes, hour)) {
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body, sound: true, data: { tab: 'quotes' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at },
      });
    }
  });
  return running;
}
export const onReminderTap = (go: () => void) => {
  const sub = Notifications.addNotificationResponseReceivedListener(go);
  return () => sub.remove();
};
