import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SleepSummary } from './analysis';

const HISTORY_KEY = 'history.v1';
const SESSION_KEY = 'session.v1';
const SETTINGS_KEY = 'settings.v1';

export interface NightRecord {
  id: string;
  startMs: number;
  endMs: number;
  summary: SleepSummary;
  wokeAt: 'smart' | 'target' | 'manual';
  partial?: boolean; // 배터리 절약 모드로 일부만 측정한 기록(점수 없음)
}

export interface Settings {
  wakeHour: number;
  wakeMinute: number;
  windowMin: number; // 얕은 잠 알람 시간대(분)
  alarmOn: boolean;
  alarmOnlyMode: boolean; // true: 알람 직전 일정 시간만 측정(배터리 절약, 점수 없음)
  leadMin: number; // 알람 몇 분 전부터 측정할지(배터리 절약 모드)
}

export const DEFAULT_SETTINGS: Settings = { wakeHour: 7, wakeMinute: 0, windowMin: 30, alarmOn: true, alarmOnlyMode: false, leadMin: 60 };

export interface SavedSession {
  startMs: number;
  db: number[];
  motion: number[];
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const loadHistory = () => readJson<NightRecord[]>(HISTORY_KEY, []);

export async function addRecord(r: NightRecord): Promise<void> {
  const list = await loadHistory();
  // 기록은 최근 90일치만 남긴다. 이벤트 목록이 커서 오래된 것은 줄인다.
  const next = [r, ...list.filter((x) => x.id !== r.id)].slice(0, 90);
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}

export const loadSettings = async (): Promise<Settings> => ({
  ...DEFAULT_SETTINGS,
  ...(await readJson<Partial<Settings>>(SETTINGS_KEY, {})),
});
export const saveSettings = (s: Settings) => AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));

/** 밤새 앱이 꺼져도 기록이 남도록 주기적으로 저장한다. */
export const saveSession = (s: SavedSession) => AsyncStorage.setItem(SESSION_KEY, JSON.stringify(s));
export const loadSession = () => readJson<SavedSession | null>(SESSION_KEY, null);
export const clearSession = () => AsyncStorage.removeItem(SESSION_KEY);

/** 다음 알람 시각(오늘 또는 내일). */
export function nextWakeMs(nowMs: number, s: Settings): number {
  const d = new Date(nowMs);
  d.setHours(s.wakeHour, s.wakeMinute, 0, 0);
  if (d.getTime() <= nowMs + 60_000) d.setDate(d.getDate() + 1);
  return d.getTime();
}
