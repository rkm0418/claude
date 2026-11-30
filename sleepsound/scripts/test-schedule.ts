import { occurrences, to12, to24, codeMatches, generateCode, CODE_LENGTH, daysSummary, allSlots } from '../src/schedule.ts';

const eq = (a: unknown, b: unknown, msg: string) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);
};
const local = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const hhmm = (ms: number) => { const d = new Date(ms); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

// 2026-11-29(일) 22:00
const now = local(2026, 11, 29, 22);
const smart = { smartOn: true, smartHour: 7, manualSlots: [], days: [] as number[] };

// 스마트 한 번: 내일 7시대 → 08:00 끝, 07:00 시작
let o = occurrences(now, smart);
eq(o.length, 1, '스마트 1회');
eq([hhmm(o[0].windowStartMs), hhmm(o[0].ms)], ['11/30 7:00', '11/30 8:00'], '스마트 시간대');

// 지금이 시간대 안(07:20)이면 아직 유효
o = occurrences(local(2026, 11, 30, 7, 20), smart);
eq(o.length, 1, '시간대 안');
eq(hhmm(o[0].ms), '11/30 8:00', '시간대 끝');

// 시간대가 이미 지났으면 다음 한 번(24시간 안)에서 제외 → 비어 있어야 함
o = occurrences(local(2026, 11, 30, 8, 30), smart);
eq(o.length, 1, '내일 7시대는 24시간 안');

// 월·수·금 반복
const mwf = { ...smart, days: [1, 3, 5] };
o = occurrences(now, mwf, 7);
eq(o.map((x) => hhmm(x.ms)), ['11/30 8:00', '12/2 8:00', '12/4 8:00'], '월수금');

// 23시대는 자정에 끝난다
o = occurrences(local(2026, 11, 29, 12), { ...smart, smartHour: 23 });
eq(hhmm(o[0].ms), '11/30 0:00', '23시대 끝');

// 일반 알람: 06:00, 06:10, 06:20 한 번만
const manual = { smartOn: false, smartHour: 7, manualSlots: [360, 370, 380], days: [] as number[] };
o = occurrences(now, manual);
eq(o.map((x) => hhmm(x.ms)), ['11/30 6:00', '11/30 6:10', '11/30 6:20'], '일반 3개');
eq(o.every((x) => !x.smart && x.ms === x.windowStartMs), true, '일반 알람 속성');

// 한 번만이면 24시간 밖의 알람은 제외
o = occurrences(local(2026, 11, 30, 5, 0), manual);
eq(o.map((x) => hhmm(x.ms)), ['11/30 6:00', '11/30 6:10', '11/30 6:20'], '같은 날 새벽');

// 개수 제한
eq(occurrences(now, { ...manual, manualSlots: allSlots(), days: [0, 1, 2, 3, 4, 5, 6] }).length, 50, '최대 50개');
eq(allSlots().length, 49, '04:00~12:00 10분 단위 49칸');

// 12시간제 변환
eq(to12(0), { pm: 0, h12: 12 }, '0시'); eq(to12(7), { pm: 0, h12: 7 }, '7시');
eq(to12(12), { pm: 1, h12: 12 }, '12시'); eq(to12(19), { pm: 1, h12: 7 }, '19시');
for (let h = 0; h < 24; h++) { const t = to12(h); eq(to24(t.pm, t.h12), h, `왕복 ${h}`); }

// 수면 방지 코드: 길이, 종류 혼합, 헷갈리는 글자 제외, 매번 다름
let seed = 42;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const seen = new Set<string>();
for (let i = 0; i < 2000; i++) {
  const c = generateCode(rnd);
  eq(c.length, CODE_LENGTH, '코드 길이');
  eq((c.match(/[A-Za-z]/g) ?? []).length >= 2, true, '영문 2개 이상 ' + c);
  eq((c.match(/[0-9]/g) ?? []).length >= 2, true, '숫자 2개 이상 ' + c);
  eq((c.match(/[^A-Za-z0-9]/g) ?? []).length >= 2, true, '특수문자 2개 이상 ' + c);
  eq(/[0OIl1]/.test(c), false, '헷갈리는 글자 없음 ' + c);
  seen.add(c);
}
eq(seen.size > 1990, true, '코드가 거의 매번 달라야 함');
const sample = generateCode(Math.random);
eq(codeMatches(sample, sample), true, '정확히 같으면 통과');
eq(codeMatches(' ' + sample + ' ', sample), true, '앞뒤 공백 무시');
eq(codeMatches(sample.toLowerCase() === sample ? sample.toUpperCase() : sample.toLowerCase(), sample), false, '대소문자 구분');
eq(codeMatches(sample.slice(0, 9), sample), false, '한 글자 모자라면 실패');
eq(codeMatches('', ''), false, '빈 코드는 통과 못 함');
eq(daysSummary([]), '한 번만', '요일'); eq(daysSummary([0, 1, 2, 3, 4, 5, 6]), '매일', '매일');
eq(daysSummary([0, 3, 1]), '월·수·일 반복', '요일 순서');
console.log('OK schedule');
