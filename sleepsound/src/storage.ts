import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SOUND_SETTINGS, SoundSettings } from './sounds';
import type { Preset } from './presets';

const SETTINGS_KEY = 'settings.v3';

export interface Settings extends SoundSettings {
  smartOn: boolean; // 켜면 시간대(예: 7시대) 안에서 얕은 잠을 찾아 깨운다. 끄면 10분 단위 일반 알람
  smartHour: number; // 0~23
  manualSlots: number[]; // 일반 알람 시각(자정부터의 분)
  days: number[]; // 반복 요일(0=일 … 6=토). 비어 있으면 한 번만
  guardOn: boolean; // 수면 방지: 울릴 때마다 나오는 무작위 10자리 코드를 입력해야 알람이 꺼진다
  reRingOn: boolean; // 끈 뒤 10분 간격으로 다시 울린다
  reRingCount: number; // 다시 울리는 횟수
  presets: Preset[]; // 저장해 둔 알람 프리셋
  armedOn: boolean; // 알람이 켜져 있는 상태(앱을 다시 열어도 이어서 대기)
}

export const DEFAULT_SETTINGS: Settings = {
  smartOn: true,
  smartHour: 7,
  manualSlots: [],
  days: [],
  guardOn: false,
  reRingOn: false,
  reRingCount: 3,
  armedOn: false,
  presets: [],
  ...DEFAULT_SOUND_SETTINGS,
};

/** 스마트 알람 시간대보다 이만큼 일찍 측정을 시작해 기준 소음과 움직임을 파악한다. */
export const WARMUP_MIN = 15;
/** 다시 울리기 간격(분). */
export const RERING_INTERVAL_MIN = 10;

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export const saveSettings = (s: Settings) => AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s)).catch(() => {});
