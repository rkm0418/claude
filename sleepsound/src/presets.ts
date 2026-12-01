import type { Settings } from './storage';
import { DAY_LABELS, DAY_VALUES, slotLabel, to12 } from './schedule';

// 알람 프리셋: 알람 설정 한 묶음을 이름 붙여 저장해 두고 한 번에 적용한다.
// 소리 파일 목록(settings.sounds)은 프리셋과 별개로 공유하고, 프리셋은 어떤 소리를 쓸지만 기억한다.

export interface PresetData {
  smartOn: boolean;
  smartHour: number;
  manualSlots: number[];
  days: number[];
  guardOn: boolean;
  reRingOn: boolean;
  reRingCount: number;
  soundMode: 'fixed' | 'random';
  fixedId: string;
  randomIds: string[];
}

export interface Preset {
  id: string;
  name: string;
  data: PresetData;
}

export const MAX_PRESETS = 12;
const asc = (a: number[]) => [...a].sort((x, y) => x - y);

/** 지금 설정을 프리셋 데이터로 복사한다. */
export function snapshot(s: Settings): PresetData {
  return {
    smartOn: s.smartOn,
    smartHour: s.smartHour,
    manualSlots: asc(s.manualSlots),
    days: asc(s.days),
    guardOn: s.guardOn,
    reRingOn: s.reRingOn,
    reRingCount: s.reRingCount,
    soundMode: s.soundMode,
    fixedId: s.fixedId,
    randomIds: [...s.randomIds].sort(),
  };
}

/** 두 설정이 실제 동작 기준으로 같은지. 지금 쓰지 않는 쪽(예: 스마트일 때의 10분 단위 시각)은 비교하지 않는다. */
export function sameData(a: PresetData, b: PresetData): boolean {
  const key = (d: PresetData) =>
    JSON.stringify({
      smartOn: d.smartOn,
      time: d.smartOn ? d.smartHour : d.manualSlots,
      days: d.days,
      guardOn: d.guardOn,
      reRing: d.reRingOn ? d.reRingCount : 0,
      sound: d.soundMode === 'random' ? d.randomIds : d.fixedId,
      soundMode: d.soundMode,
    });
  return key(a) === key(b);
}

/** "오전 7시 · 월수금" 같은 기본 이름. */
export function defaultName(d: PresetData): string {
  let time: string;
  if (d.smartOn) {
    const { pm, h12 } = to12(d.smartHour);
    time = `${pm ? '오후' : '오전'} ${h12}시`;
  } else {
    time = d.manualSlots.length === 1 ? slotLabel(d.manualSlots[0]) : `${d.manualSlots.length}개 알람`;
  }
  const days =
    d.days.length === 7
      ? '매일'
      : DAY_VALUES.filter((v) => d.days.includes(v)).map((v) => DAY_LABELS[DAY_VALUES.indexOf(v)]).join('');
  return [time, days].filter(Boolean).join(' · ');
}

/** 카드 제목 = 시간대. 스마트: "오전 7시대", 직접 알람: "06:00·06:10 외 2" */
export function presetTitle(d: PresetData): string {
  if (d.smartOn) {
    const { pm, h12 } = to12(d.smartHour);
    return `${pm ? '오후' : '오전'} ${h12}시대`;
  }
  const labels = asc(d.manualSlots).map(slotLabel);
  if (labels.length === 0) return '시각 없음';
  return labels.length <= 3 ? labels.join('·') : `${labels.slice(0, 3).join('·')} 외 ${labels.length - 3}`;
}

/** 카드 둘째 줄: "월수금 · 수면 방지 · 재알람 3회" */
export function presetSub(d: PresetData): string {
  const parts: string[] = [];
  parts.push(
    d.days.length === 0
      ? '한 번'
      : d.days.length === 7
        ? '매일'
        : DAY_VALUES.filter((v) => d.days.includes(v)).map((v) => DAY_LABELS[DAY_VALUES.indexOf(v)]).join(''),
  );
  if (d.guardOn) parts.push('수면 방지');
  if (d.reRingOn) parts.push(`재알람 ${d.reRingCount}회`);
  return parts.join(' · ');
}

/** 한 줄 요약(시간대 + 나머지). */
export const presetDetail = (d: PresetData) => `${presetTitle(d)} · ${presetSub(d)}`;

/** 프리셋을 설정에 적용할 값. 지워진 소리를 가리키면 기본 알람음으로 바꾼다. */
export function toPatch(d: PresetData, validSoundIds: string[]): Partial<Settings> {
  const ok = (id: string) => validSoundIds.includes(id);
  const randomIds = d.randomIds.filter(ok);
  return {
    smartOn: d.smartOn,
    smartHour: d.smartHour,
    manualSlots: [...d.manualSlots],
    days: [...d.days],
    guardOn: d.guardOn,
    reRingOn: d.reRingOn,
    reRingCount: d.reRingCount,
    soundMode: d.soundMode,
    fixedId: ok(d.fixedId) ? d.fixedId : 'default',
    randomIds: randomIds.length ? randomIds : ['default'],
  };
}

/** 스와이프로 시간대를 훑어 고를 수 있게 이른 시간부터 늘어놓는다(같은 시간이면 저장한 순서). */
export function sortByTime(list: Preset[]): Preset[] {
  const key = (d: PresetData) => (d.smartOn ? d.smartHour * 60 : d.manualSlots.length ? Math.min(...d.manualSlots) : 24 * 60);
  return list.map((p, i) => ({ p, i })).sort((a, b) => key(a.p.data) - key(b.p.data) || a.i - b.i).map((x) => x.p);
}

/** 새 프리셋을 추가한다(시간대 순으로 정렬). 가득 찼으면 null. 이름이 비면 기본 이름을 쓴다. */
export function addPreset(list: Preset[], name: string, data: PresetData, now = Date.now()): Preset[] | null {
  if (list.length >= MAX_PRESETS) return null;
  const nm = name.trim() || defaultName(data);
  return sortByTime([...list, { id: String(now), name: nm, data }]);
}

export const removePreset = (list: Preset[], id: string) => list.filter((p) => p.id !== id);

// ── 여러 개를 한꺼번에 고쳐 쓰기(꾹 눌러 선택) ──
export const removePresets = (list: Preset[], ids: string[]) => list.filter((p) => !ids.includes(p.id));

/** 고른 프리셋들의 내용을 지금 설정으로 덮어쓴다(이름은 그대로). */
export function overwritePresets(list: Preset[], ids: string[], data: PresetData): Preset[] {
  return list.map((p) => (ids.includes(p.id) ? { ...p, data: { ...data, manualSlots: [...data.manualSlots], days: [...data.days], randomIds: [...data.randomIds] } } : p));
}

export const toggleId = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
