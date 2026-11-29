import { analyzeNight, detectSnoring, shouldSmartWake } from '../src/analysis.ts';

// 합성 데이터: 8시간, 방 소음 -55dB, 중간에 코골이 구간, 뒤척임, 소음 포함
function synth(): number[] {
  const n = 8 * 3600;
  const out: number[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  for (let t = 0; t < n; t++) {
    let v = -55 + (rnd() - 0.5) * 3;
    if (t > 2 * 3600 && t < 2 * 3600 + 1200 && t % 4 === 0) v = -38; // 코골이: 4초 간격
    if (t % 5400 === 3000) v = -35; // 뒤척임
    if (t > 5 * 3600 && t < 5 * 3600 + 40) v = -30; // 소음
    out.push(v);
  }
  return out;
}

const s = analyzeNight(synth())!;
console.log({ ...s, epochs: s.epochs.length, events: s.events.map((e) => `${e.kind}@${e.start}-${e.end}`) });
const stages = s.epochs.map((e) => e.stage[0]).join('');
console.log(stages);
if (s.snoreEvents < 1) throw new Error('코골이 감지 실패');
if (s.score < 0 || s.score > 100) throw new Error('점수 범위 오류');
if (analyzeNight(new Array(600).fill(-50)) !== null) throw new Error('짧은 기록은 null이어야 함');
// 간격이 불규칙한(1~15초 랜덤) 큰 소리는 코골이로 세지 않아야 한다
let seed2 = 11;
const rnd2 = () => ((seed2 = (seed2 * 1664525 + 1013904223) % 4294967296) / 4294967296);
const irregular = new Array(3000).fill(0);
for (let t = 0; t < irregular.length; t += 1 + Math.floor(rnd2() * 15)) irregular[t] = 20;
const noSnore = detectSnoring(irregular);
console.log('불규칙 패턴 코골이 수:', noSnore.length);
if (noSnore.length > 2) throw new Error('불규칙 소리를 코골이로 오탐');
// 센서 데이터: 뒤척임 3번만 있는 조용한 밤
const motion = new Array(8 * 3600).fill(0).map((_, i) => 0.002 + (i % 3) * 0.0005);
for (const t0 of [3000, 13800, 24600]) for (let k = 0; k < 4; k++) motion[t0 + k] = 0.2;
const withMotion = analyzeNight(synth(), motion)!;
console.log('센서 사용:', withMotion.usedMotion, '뒤척임:', withMotion.movementCount);
if (!withMotion.usedMotion || withMotion.movementCount !== 3) throw new Error('센서 뒤척임 집계 오류');
if (analyzeNight(synth(), new Array(8 * 3600).fill(0))!.usedMotion) throw new Error('0뿐인 센서는 무시해야 함');

// 스마트 알람
const T = 7 * 3600_000;
if (shouldSmartWake([], [], T - 40 * 60_000, T, 30)) throw new Error('알람 시간대 전엔 깨우면 안 됨');
if (!shouldSmartWake([], [0.1, 0.1], T - 10 * 60_000, T, 30)) throw new Error('시간대 안 뒤척임엔 깨워야 함');
if (shouldSmartWake([], new Array(120).fill(0), T - 10 * 60_000, T, 30)) throw new Error('움직임 없으면 기다려야 함');
if (!shouldSmartWake([], [], T, T, 30)) throw new Error('목표 시각엔 깨워야 함');
console.log('OK');
