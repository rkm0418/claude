import { snapshot, sameData, defaultName, presetTitle, presetSub, presetDetail, sortByTime, toPatch, addPreset, removePreset, removePresets, overwritePresets, toggleId, MAX_PRESETS } from '../src/presets.ts';
import type { Settings } from '../src/storage';

const eq = (a: unknown, b: unknown, msg: string) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);
};
const base = {
  smartOn: true, smartHour: 7, manualSlots: [370, 360], days: [5, 1, 3], guardOn: true, reRingOn: true, reRingCount: 3,
  soundMode: 'random', fixedId: 'default', randomIds: ['b', 'default', 'a'], sounds: [], armedOn: false, presets: [],
} as unknown as Settings;

// 스냅샷은 복사본이고 정렬돼 있다
const d = snapshot(base);
eq(d.days, [1, 3, 5], '요일 정렬'); eq(d.manualSlots, [360, 370], '시각 정렬'); eq(d.randomIds, ['a', 'b', 'default'], '소리 정렬');
base.days.push(6); eq(d.days, [1, 3, 5], '원본을 바꿔도 스냅샷은 그대로'); base.days.pop();

// 같은 설정 판별: 쓰지 않는 쪽은 무시
eq(sameData(snapshot(base), snapshot({ ...base, days: [5, 3, 1] } as Settings)), true, '요일 순서만 달라도 같은 설정');
eq(sameData(snapshot(base), snapshot({ ...base, days: [1, 3, 5, 6] } as Settings)), false, '요일이 다르면 다른 설정');
eq(sameData(d, snapshot({ ...base, manualSlots: [400] } as Settings)), true, '스마트일 때 10분 단위 시각은 무시');
eq(sameData(d, snapshot({ ...base, smartHour: 8 } as Settings)), false, '시간이 다르면 다름');
eq(sameData(d, snapshot({ ...base, guardOn: false } as Settings)), false, '수면 방지가 다르면 다름');
eq(sameData(d, snapshot({ ...base, reRingOn: false } as Settings)), false, '다시 울리기가 다르면 다름');
eq(sameData(snapshot({ ...base, reRingOn: false, reRingCount: 2 } as Settings), snapshot({ ...base, reRingOn: false, reRingCount: 5 } as Settings)), true, '꺼져 있으면 횟수는 무시');
eq(sameData(snapshot({ ...base, soundMode: 'fixed', fixedId: 'a', randomIds: ['x'] } as Settings), snapshot({ ...base, soundMode: 'fixed', fixedId: 'a', randomIds: ['y'] } as Settings)), true, '고정 모드에서는 랜덤 후보 무시');

// 기본 이름
eq(defaultName(snapshot({ ...base, days: [1, 3, 5] } as Settings)), '오전 7시 · 월수금', '이름: 스마트');
eq(defaultName(snapshot({ ...base, smartHour: 19, days: [0, 1, 2, 3, 4, 5, 6] } as Settings)), '오후 7시 · 매일', '이름: 매일');
eq(defaultName(snapshot({ ...base, smartOn: false, manualSlots: [360], days: [] } as Settings)), '06:00', '이름: 일반 1개');
eq(defaultName(snapshot({ ...base, smartOn: false, manualSlots: [360, 370, 380], days: [6, 0] } as Settings)), '3개 알람 · 토일', '이름: 일반 여러 개');
eq(defaultName(snapshot({ ...base, smartHour: 0, days: [] } as Settings)), '오전 12시', '이름: 0시는 12시');

// 카드 요약
eq(presetDetail(snapshot({ ...base, days: [1, 3, 5] } as Settings)), '오전 7시대 · 월수금 · 수면 방지 · 재알람 3회', '요약: 스마트');
eq(presetDetail(snapshot({ ...base, smartOn: false, manualSlots: [360, 370], days: [], guardOn: false, reRingOn: false } as Settings)), '06:00·06:10 · 한 번', '요약: 직접 알람');
eq(presetDetail(snapshot({ ...base, smartOn: false, manualSlots: [360, 370, 380, 390, 400], days: [0, 1, 2, 3, 4, 5, 6], guardOn: false, reRingOn: false } as Settings)), '06:00·06:10·06:20 외 2 · 매일', '요약: 많을 때 줄임');

// 적용: 지워진 소리는 기본 알람음으로
const patch = toPatch(snapshot(base), ['default', 'a']);
eq(patch.randomIds, ['a', 'default'], '지워진 소리 제외'); eq(patch.fixedId, 'default', '고정 소리');
eq(toPatch({ ...d, soundMode: 'fixed', fixedId: 'gone', randomIds: ['gone'] }, ['default']).fixedId, 'default', '없는 소리는 기본음');
eq(toPatch({ ...d, randomIds: ['gone'] }, ['default']).randomIds, ['default'], '후보가 모두 없으면 기본음');
eq(toPatch(d, ['default', 'a', 'b']).smartHour, 7, '시간 적용');

// 추가/삭제/한도
let list = addPreset([], '  ', d, 1)!;
eq(list[0].name, '오전 7시 · 월수금', '빈 이름은 기본 이름'); eq(list[0].id, '1', 'id');
list = addPreset(list, '출근', d, 2)!; eq(list.map((p) => p.name), ['오전 7시 · 월수금', '출근'], '순서');
eq(removePreset(list, '1').map((p) => p.id), ['2'], '삭제');
let full: ReturnType<typeof addPreset> = [];
for (let i = 0; i < MAX_PRESETS; i++) full = addPreset(full!, 'p' + i, d, i)!;
eq(addPreset(full!, 'x', d, 99), null, '가득 차면 null');
// 여러 개 선택·수정
eq(toggleId(['a'], 'b'), ['a', 'b'], '선택 추가'); eq(toggleId(['a', 'b'], 'a'), ['b'], '선택 해제');
let L = addPreset([], '가', d, 1)!; L = addPreset(L, '나', d, 2)!; L = addPreset(L, '다', d, 3)!;
eq(removePresets(L, ['1', '3']).map((p) => p.name), ['나'], '여러 개 삭제');
eq(removePresets(L, []).length, 3, '아무것도 안 고르면 그대로');
const cur2 = snapshot({ ...base, smartHour: 9, days: [6, 0] } as Settings);
const O = overwritePresets(L, ['1', '2'], cur2);
eq(O.map((p) => p.data.smartHour), [9, 9, 7], '선택한 것만 덮어씀'); eq(O.map((p) => p.name), ['가', '나', '다'], '이름은 그대로');
cur2.days.push(3); eq(O[0].data.days, [0, 6], '덮어쓴 뒤 원본을 바꿔도 영향 없음');
// 카드 제목은 시간대, 둘째 줄은 나머지
eq(presetTitle(snapshot({ ...base, days: [1, 3, 5] } as Settings)), '오전 7시대', '제목: 스마트');
eq(presetSub(snapshot({ ...base, days: [1, 3, 5] } as Settings)), '월수금 · 수면 방지 · 재알람 3회', '둘째 줄');
eq(presetTitle(snapshot({ ...base, smartOn: false, manualSlots: [380, 360, 370, 390, 400] } as Settings)), '06:00·06:10·06:20 외 2', '제목: 직접 알람');
eq(presetTitle(snapshot({ ...base, smartOn: false, manualSlots: [] } as Settings)), '시각 없음', '제목: 시각 없음');
// 시간대 순서로 정렬된다(스마트: 이른 시간부터, 같은 시간이면 저장 순서)
const mk = (h: number, days: number[]) => snapshot({ ...base, smartHour: h, days } as Settings);
let T = addPreset([], 'x', mk(19, []), 1)!; T = addPreset(T, 'x', mk(6, [1]), 2)!; T = addPreset(T, 'x', mk(7, []), 3)!; T = addPreset(T, 'x', mk(7, [2]), 4)!;
eq(T.map((p) => p.id), ['2', '3', '4', '1'], '시간대 순 정렬');
eq(sortByTime(T).map((p) => p.id), ['2', '3', '4', '1'], '정렬은 멱등');
const M = sortByTime([{ id: 'a', name: '', data: { ...mk(0, []), smartOn: false, manualSlots: [400] } }, { id: 'b', name: '', data: { ...mk(0, []), smartOn: false, manualSlots: [360, 500] } }]);
eq(M.map((p) => p.id), ['b', 'a'], '직접 알람은 가장 이른 시각 기준');
console.log('OK presets');
