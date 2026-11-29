import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_SOUND_SETTINGS, SoundSettings } from './sounds';

const SETTINGS_KEY = 'settings.v2';

export interface Settings extends SoundSettings {
  wakeHour: number;
  wakeMinute: number;
  smartOn: boolean; // false면 정각에만 울린다
  windowMin: number; // 얕은 잠 알람 시간대(분): 기상 시각 몇 분 전부터 깨울 수 있는지
  keepScreenOn: boolean; // false면 화면이 꺼져도 측정(개발 빌드 전용)
}

export const DEFAULT_SETTINGS: Settings = { wakeHour: 7, wakeMinute: 0, smartOn: true, windowMin: 30, keepScreenOn: true, ...DEFAULT_SOUND_SETTINGS };

/** 알람 시간대보다 이만큼 일찍 측정을 시작해 기준 소음과 움직임을 파악한다. */
export const WARMUP_MIN = 15;

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export const saveSettings = (s: Settings) => AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s)).catch(() => {});

/** 다음 알람 시각(오늘 또는 내일). */
export function nextWakeMs(nowMs: number, s: Settings): number {
  const d = new Date(nowMs);
  d.setHours(s.wakeHour, s.wakeMinute, 0, 0);
  if (d.getTime() <= nowMs + 60_000) d.setDate(d.getDate() + 1);
  return d.getTime();
}
