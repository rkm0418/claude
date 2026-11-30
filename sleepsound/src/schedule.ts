// 알람 일정 계산(순수 함수). 요일 반복, 스마트(시간대) 알람, 10분 단위 일반 알람을 다룬다.

export interface ScheduleSettings {
  smartOn: boolean;
  smartHour: number; // 0~23. 7이면 "7시대" = 07:00~08:00 사이에 얕은 잠을 찾아 깨운다
  manualSlots: number[]; // 일반 알람 시각들(자정부터의 분). 04:00~12:00, 10분 단위
  days: number[]; // 반복 요일. 0=일 … 6=토. 비어 있으면 다음 한 번만
}

export interface Occurrence {
  ms: number; // 반드시 울려야 하는 시각(스마트: 시간대의 끝)
  windowStartMs: number; // 스마트: 시간대 시작, 일반 알람: ms와 같음
  smart: boolean;
}

export const SLOT_MIN = 4 * 60;
export const SLOT_MAX = 12 * 60;
export const SLOT_STEP = 10;
export const SMART_WINDOW_MIN = 60;

export function allSlots(): number[] {
  const out: number[] = [];
  for (let m = SLOT_MIN; m <= SLOT_MAX; m += SLOT_STEP) out.push(m);
  return out;
}

export function slotLabel(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** 24시간제 시(0~23) ↔ 오전/오후 + 12시간제(1~12) */
export function to12(h24: number): { pm: 0 | 1; h12: number } {
  const pm = h24 >= 12 ? 1 : 0;
  const h = h24 % 12;
  return { pm, h12: h === 0 ? 12 : h };
}
export function to24(pm: 0 | 1, h12: number): number {
  return (h12 % 12) + (pm ? 12 : 0);
}

const at = (day: Date, minutes: number) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes, 0, 0).getTime();

/** 앞으로 울릴 알람들(가까운 순). 반복이면 14일 앞까지, 아니면 24시간 안. */
export function occurrences(now: number, s: ScheduleSettings, horizonDays = 14, max = 50): Occurrence[] {
  const out: Occurrence[] = [];
  const base = new Date(now);
  base.setHours(0, 0, 0, 0);
  const limit = s.days.length === 0 ? now + 24 * 3600_000 : Infinity;
  for (let d = 0; d <= horizonDays; d++) {
    const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + d);
    if (s.days.length > 0 && !s.days.includes(day.getDay())) continue;
    if (s.smartOn) {
      const start = at(day, s.smartHour * 60);
      const end = at(day, (s.smartHour + 1) * 60);
      if (end > now + 60_000 && end <= limit) out.push({ ms: end, windowStartMs: start, smart: true });
    } else {
      for (const m of s.manualSlots) {
        const ms = at(day, m);
        if (ms > now + 60_000 && ms <= limit) out.push({ ms, windowStartMs: ms, smart: false });
      }
    }
  }
  out.sort((a, b) => a.ms - b.ms);
  return out.slice(0, max);
}

export const DAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'];
export const DAY_VALUES = [1, 2, 3, 4, 5, 6, 0]; // 위 라벨과 같은 순서의 getDay() 값

export function daysSummary(days: number[]): string {
  if (days.length === 0) return '한 번만';
  if (days.length === 7) return '매일';
  return DAY_VALUES.filter((v) => days.includes(v)).map((v) => DAY_LABELS[DAY_VALUES.indexOf(v)]).join('·') + ' 반복';
}

// ── 수면 방지: 알람이 울릴 때마다 만드는 무작위 확인 코드 ──
// 폰 키보드에서 헷갈리는 글자(0/O, 1/l/I)는 뺀다.
const LETTERS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SPECIALS = '!@#$%&*?+=-_';
export const CODE_LENGTH = 10;

/** 영문·숫자·특수문자가 모두 들어간 10자리 무작위 코드. rand는 테스트용으로 바꿀 수 있다. */
export function generateCode(rand: () => number = Math.random): string {
  const pick = (set: string) => set[Math.floor(rand() * set.length) % set.length];
  const chars: string[] = [];
  // 종류마다 최소 2개를 보장하고 나머지는 전체에서 고른다.
  for (let i = 0; i < 2; i++) chars.push(pick(LETTERS), pick(DIGITS), pick(SPECIALS));
  const all = LETTERS + DIGITS + SPECIALS;
  while (chars.length < CODE_LENGTH) chars.push(pick(all));
  // 섞기(Fisher–Yates)
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1)) % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

/** 입력이 코드와 정확히 같은지(대소문자 구분, 앞뒤 공백만 무시). */
export function codeMatches(input: string, code: string): boolean {
  return code.length > 0 && input.trim() === code;
}
