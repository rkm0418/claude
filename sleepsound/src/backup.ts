import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// 앱이 꺼지거나 화면이 꺼져 감지가 멈춰도 울리는 OS 알림 알람(기기 기본 알림음).
const CHANNEL = 'wake-backup';
type Kind = 'alarm' | 'rering';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensureReady(): Promise<boolean> {
  try {
    const perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return false;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'OS 백업 알람',
        importance: Notifications.AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 500, 300, 500],
      });
    }
    return true;
  } catch {
    return false;
  }
}

async function cancelKind(kind: Kind): Promise<void> {
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      all
        .filter((n) => (n.content.data as { kind?: string } | null)?.kind === kind)
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
  } catch {}
}

async function schedule(ms: number, kind: Kind, title: string, body: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: 'default', data: { kind, t: ms } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(ms), channelId: CHANNEL },
  });
}

/** 앞으로의 알람 시각마다 OS 알림을 예약한다(기존 알람 알림은 모두 교체). */
export async function syncAlarmNotifications(times: number[]): Promise<boolean> {
  if (!(await ensureReady())) return false;
  await cancelKind('alarm');
  try {
    // iOS는 예약 알림이 64개까지라 가까운 것부터 최대 50개만 건다.
    for (const ms of times.slice(0, 50)) await schedule(ms, 'alarm', '일어날 시간이에요 ☀️', 'OS 백업 알람이에요.');
    return true;
  } catch {
    return false;
  }
}

/** 이미 깨어나서 처리한 시각의 알림만 취소한다. */
export async function cancelAlarmNotificationAt(ms: number): Promise<void> {
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      all
        .filter((n) => {
          const d = n.content.data as { kind?: string; t?: number } | null;
          return d?.kind === 'alarm' && d.t === ms;
        })
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
  } catch {}
}

export async function scheduleReRing(ms: number): Promise<void> {
  try {
    await cancelKind('rering');
    if (await ensureReady()) await schedule(ms, 'rering', '다시 일어날 시간이에요 ⏰', '다시 울리는 알람이에요.');
  } catch {}
}

export const cancelReRings = () => cancelKind('rering');

export async function cancelEverything(): Promise<void> {
  await cancelKind('alarm');
  await cancelKind('rering');
}
