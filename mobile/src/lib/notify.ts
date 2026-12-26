import * as Notifications from 'expo-notifications';
import { fetchPlans } from './plans';
import { supabase } from './supabase';
import { formatRupiah } from './money';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

let pushToken: string | null = null;
export const hasPush = () => pushToken !== null;

export async function setupNotifications(): Promise<boolean> {
  await Notifications.setNotificationChannelAsync('default', { name: 'Umum', importance: Notifications.AndroidImportance.DEFAULT });
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return false;
  try {
    // Gagal jika APK dibuat tanpa google-services.json; pengingat lokal tetap jalan.
    const token = (await Notifications.getDevicePushTokenAsync()).data as string;
    const { error } = await supabase.from('device_tokens').upsert({ token, updated_at: new Date().toISOString() });
    pushToken = error ? null : token;
  } catch { pushToken = null; }
  return true;
}

export async function clearNotifications() {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (pushToken) await supabase.from('device_tokens').delete().eq('token', pushToken);
  pushToken = null;
}

export const showNow = (title: string, body: string) =>
  Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });

/** Tanpa push dari server, jadwalkan pengingat di HP sendiri. */
export async function scheduleDateReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (hasPush()) return;
  const now = new Date();
  const [plans, prefs] = await Promise.all([
    fetchPlans(now, new Date(now.getTime() + 60 * 86400000)),
    supabase.from('notification_prefs').select('*').maybeSingle(),
  ]);
  const at = (date: Date, title: string, body: string) => date > new Date()
    ? Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date } })
    : Promise.resolve('');
  for (const p of plans.filter((x) => !x.completed_at).slice(0, 20)) {
    const d = new Date(p.starts_at);
    const morning = (plus: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus, 8);
    if (prefs.data?.date_reminder !== false) await at(morning(-1), 'Besok ada jadwal dating', p.title);
    if (prefs.data?.budget_day !== false) await at(morning(0), 'Hari ini dating 💕', `${p.title} · budget ${formatRupiah(p.planned)}`);
  }
}
