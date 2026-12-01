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

/** 카드 둘째 줄: "오전 7시대 · 월수금 · 수면 방지 · 재알람 3회" */
export function presetDetail(d: PresetData): string {
  const parts: string[] = [];
  if (d.smartOn) {
    const { pm, h12 } = to12(d.smartHour);
    parts.push(`${pm ? '오후' : '오전'} ${h12}시대`);
  } else {
    const labels = asc(d.manualSlots).map(slotLabel);
    parts.push(labels.length <= 3 ? labels.join('·') : `${labels.slice(0, 3).join('·')} 외 ${labels.length - 3}`);
  }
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

/** 새 프리셋을 맨 뒤에 추가한다. 가득 찼으면 null. 이름이 비면 기본 이름을 쓴다. */
export function addPreset(list: Preset[], name: string, data: PresetData, now = Date.now()): Preset[] | null {
  if (list.length >= MAX_PRESETS) return null;
  const nm = name.trim() || defaultName(data);
  return [...list, { id: String(now), name: nm, data }];
}

export const removePreset = (list: Preset[], id: string) => list.filter((p) => p.id !== id);

// ── 여러 개를 한꺼번에 고쳐 쓰기(꾹 눌러 선택) ──
export const removePresets = (list: Preset[], ids: string[]) => list.filter((p) => !ids.includes(p.id));

/** 고른 프리셋들의 내용을 지금 설정으로 덮어쓴다(이름은 그대로). */
export function overwritePresets(list: Preset[], ids: string[], data: PresetData): Preset[] {
  return list.map((p) => (ids.includes(p.id) ? { ...p, data: { ...data, manualSlots: [...data.manualSlots], days: [...data.days], randomIds: [...data.randomIds] } } : p));
}

export function renamePreset(list: Preset[], id: string, name: string): Preset[] {
  const nm = name.trim();
  return nm ? list.map((p) => (p.id === id ? { ...p, name: nm } : p)) : list;
}

export const toggleId = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

// ── 이름은 타이핑하지 않고 스와이프로 고른다 ──
export const NAME_OPTIONS = ['출근', '등교', '주말', '휴일', '운동', '낮잠', '공부', '여행', '야간'];

/** 맨 앞은 설정으로 만든 자동 이름, 뒤는 자주 쓰는 이름들. */
export function nameChoices(d: PresetData): string[] {
  return [defaultName(d), ...NAME_OPTIONS];
}
