import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// 앱이 꺼지거나 화면이 꺼져 감지가 멈춰도 정각에는 울리는 OS 백업 알람.
const CHANNEL = 'wake-backup';
let scheduledId: string | null = null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function scheduleBackupAlarm(targetMs: number): Promise<boolean> {
  try {
    const perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return false;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: '정각 백업 알람',
        importance: Notifications.AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 500, 300, 500],
      });
    }
    await cancelBackupAlarm();
    scheduledId = await Notifications.scheduleNotificationAsync({
      content: {
        title: '일어날 시간이에요 ☀️',
        body: '정각 백업 알람이에요.',
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(targetMs),
        channelId: CHANNEL,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelBackupAlarm(): Promise<void> {
  try {
    if (scheduledId) await Notifications.cancelScheduledNotificationAsync(scheduledId);
  } catch {}
  scheduledId = null;
}
