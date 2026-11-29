// 소리 크기(dB) 샘플로 수면을 추정하는 순수 함수 모음.
// 입력은 1초 간격의 마이크 레벨(dBFS, 0이 최대, 대략 -160~0).

export type Stage = 'awake' | 'light' | 'deep' | 'rem';
export type EventKind = 'snore' | 'movement' | 'noise';

export interface SleepEvent {
  kind: EventKind;
  start: number; // 초 (녹음 시작 기준)
  end: number;
  peak: number; // 기준 소음 대비 최대 dB
}

export interface Epoch {
  start: number; // 초
  stage: Stage;
  activity: number;
  snoring: boolean;
}

export interface SleepSummary {
  totalSec: number;
  asleepSec: number;
  latencySec: number; // 잠들기까지 걸린 시간
  awakeSec: number;
  lightSec: number;
  deepSec: number;
  remSec: number;
  efficiency: number; // 0~1
  snoreSec: number;
  snoreEvents: number;
  movementCount: number;
  noiseCount: number;
  score: number; // 0~100
  epochs: Epoch[];
  events: SleepEvent[];
  noiseFloorDb: number;
  usedMotion: boolean; // 가속도 센서(침대 진동)를 분석에 썼는지
}

export const EPOCH_SEC = 300;
const MIN_SAMPLE_DB = -80;

/** 하위 분위수를 계산한다. */
export function quantile(values: number[], q: number): number {
  if (values.length === 0) return MIN_SAMPLE_DB;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))));
  return sorted[pos];
}

/** 순간적인 마이크 오류값을 정리하고 너무 작은 값을 잘라낸다. */
export function cleanSamples(raw: number[]): number[] {
  return raw.map((v) => (Number.isFinite(v) ? Math.max(MIN_SAMPLE_DB, Math.min(0, v)) : MIN_SAMPLE_DB));
}

/**
 * 방 안 기본 소음(noise floor)을 천천히 따라가는 기준선.
 * 3분 구간의 하위 20% 값을 쓰고, 전체 평균을 위로 끌어올리지 않도록 중앙값 필터를 한 번 더 건다.
 */
export function baseline(samples: number[], windowSec = 180): number[] {
  const out: number[] = new Array(samples.length);
  const half = Math.floor(windowSec / 2);
  const step = 15; // 계산량을 줄이려고 15초마다만 새로 구한다
  let last = quantile(samples.slice(0, Math.min(samples.length, windowSec)), 0.2);
  for (let i = 0; i < samples.length; i++) {
    if (i % step === 0) {
      const from = Math.max(0, i - half);
      const to = Math.min(samples.length, i + half);
      last = quantile(samples.slice(from, to), 0.2);
    }
    out[i] = last;
  }
  return out;
}

interface Peak {
  t: number;
  rel: number;
}

/** 주변보다 튀어나온 소리 봉우리를 찾는다. */
function findPeaks(rel: number[], threshold: number): Peak[] {
  const peaks: Peak[] = [];
  for (let i = 1; i < rel.length - 1; i++) {
    if (rel[i] >= threshold && rel[i] >= rel[i - 1] && rel[i] > rel[i + 1]) {
      peaks.push({ t: i, rel: rel[i] });
    }
  }
  return peaks;
}

/**
 * 코골이: 2~8초 간격으로 규칙적으로 반복되는 소리 봉우리가 4번 이상 이어지는 구간.
 * 말소리나 소음은 간격이 불규칙해서 걸러진다.
 */
export function detectSnoring(rel: number[], threshold = 7): SleepEvent[] {
  const peaks = findPeaks(rel, threshold);
  const events: SleepEvent[] = [];
  let run: Peak[] = [];

  const flush = () => {
    if (run.length >= 5) {
      const gaps = run.slice(1).map((p, i) => p.t - run[i].t);
      const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      const variance = gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length;
      const cv = Math.sqrt(variance) / mean;
      // 호흡 주기(3~6초)로 규칙적이고, 소리 크기도 비슷해야 코골이로 본다.
      const amps = run.map((p) => p.rel);
      const ampMean = amps.reduce((a, b) => a + b, 0) / amps.length;
      const ampStd = Math.sqrt(amps.reduce((a, b) => a + (b - ampMean) ** 2, 0) / amps.length);
      if (cv < 0.25 && mean >= 3 && mean <= 6.5 && ampStd < 5) {
        events.push({
          kind: 'snore',
          start: run[0].t,
          end: run[run.length - 1].t + 2,
          peak: Math.max(...run.map((p) => p.rel)),
        });
      }
    }
    run = [];
  };

  for (const p of peaks) {
    const prev = run[run.length - 1];
    if (!prev || (p.t - prev.t >= 2 && p.t - prev.t <= 8)) run.push(p);
    else {
      flush();
      run = [p];
    }
  }
  flush();

  // 가까운 구간(30초 이내)은 하나로 합친다.
  const merged: SleepEvent[] = [];
  for (const e of events) {
    const last = merged[merged.length - 1];
    if (last && e.start - last.end <= 30) {
      last.end = e.end;
      last.peak = Math.max(last.peak, e.peak);
    } else merged.push({ ...e });
  }
  return merged;
}

/** 가속도 센서의 1초당 움직임 양(g)에서 뒤척임을 찾는다. 침대 위 폰이 흔들린 순간. */
export const MOTION_THRESHOLD = 0.04;

export function motionIsUsable(motion?: number[]): motion is number[] {
  if (!motion || motion.length < 600) return false;
  // 센서가 아예 안 움직이거나(0만 나옴) 값이 비정상이면 쓰지 않는다.
  const finite = motion.filter((v) => Number.isFinite(v));
  if (finite.length < motion.length * 0.8) return false;
  // 뒤척임은 드물어서 분위수 대신, 센서가 실제로 값을 내보내는지(변동이 있는지)만 본다.
  return Math.max(...finite) - Math.min(...finite) > 0.005;
}

export function detectMotionEvents(motion: number[]): SleepEvent[] {
  const events: SleepEvent[] = [];
  let i = 0;
  while (i < motion.length) {
    if (motion[i] >= MOTION_THRESHOLD) {
      let j = i;
      let peak = motion[i];
      let gap = 0;
      while (j + 1 < motion.length && gap < 3) {
        j++;
        if (motion[j] >= MOTION_THRESHOLD) {
          gap = 0;
          peak = Math.max(peak, motion[j]);
        } else gap++;
      }
      const end = j + 1 - gap;
      events.push({ kind: 'movement', start: i, end, peak: Math.round(peak * 100) / 100 });
      i = j + 1;
    } else i++;
  }
  return events;
}

/** 뒤척임(짧고 갑작스러운 소리)과 소음/말소리(길게 이어지는 큰 소리)를 찾는다. */
export function detectDisturbances(rel: number[], snores: SleepEvent[]): SleepEvent[] {
  const inSnore = (t: number) => snores.some((s) => t >= s.start - 1 && t <= s.end + 1);
  const events: SleepEvent[] = [];
  let i = 0;
  while (i < rel.length) {
    if (rel[i] >= 12 && !inSnore(i)) {
      let j = i;
      let peak = rel[i];
      while (j + 1 < rel.length && rel[j + 1] >= 9) {
        j++;
        peak = Math.max(peak, rel[j]);
      }
      const len = j - i + 1;
      events.push({ kind: len >= 8 ? 'noise' : 'movement', start: i, end: j + 1, peak });
      i = j + 4; // 같은 동작이 여러 번 세어지지 않도록 잠깐 건너뛴다
    } else i++;
  }
  return events;
}

/** 5분 구간별 활동량과 수면 단계를 추정한다. */
export function classifyEpochs(
  rel: number[],
  events: SleepEvent[],
  snores: SleepEvent[],
  motion?: number[],
): Epoch[] {
  const total = rel.length;
  const epochCount = Math.max(1, Math.ceil(total / EPOCH_SEC));
  const epochs: Epoch[] = [];
  const activities: number[] = [];
  for (let e = 0; e < epochCount; e++) {
    const start = e * EPOCH_SEC;
    const end = Math.min(total, start + EPOCH_SEC);
    const inside = events.filter((ev) => ev.start >= start && ev.start < end);
    const moves = inside.filter((ev) => ev.kind === 'movement').length;
    const noises = inside.filter((ev) => ev.kind === 'noise').length;
    const slice = rel.slice(start, end);
    const loudShare = slice.filter((v) => v >= 6).length / Math.max(1, slice.length);
    // 센서가 있으면 움직인 시간의 비율도 활동량에 더한다(큰 뒤척임일수록 깊은 잠에서 멀다).
    let motionShare = 0;
    if (motion) {
      const m = motion.slice(start, end);
      motionShare = m.filter((v) => v >= MOTION_THRESHOLD).length / Math.max(1, m.length);
    }
    activities.push(moves + noises * 2 + loudShare * 4 + motionShare * 12);
  }

  const asleepIdx = firstAsleepEpoch(activities);
  const maxA = Math.max(1, ...activities);
  for (let e = 0; e < epochCount; e++) {
    const start = e * EPOCH_SEC;
    const end = start + EPOCH_SEC;
    const a = activities[e];
    const snoring = snores.some((s) => s.start < end && s.end > start);
    let stage: Stage;
    if (e < asleepIdx || a >= 3) stage = 'awake';
    else {
      // 잠든 뒤 경과 시간 기준으로 약 90분 주기를 가정한다.
      const sinceSleep = (start - asleepIdx * EPOCH_SEC) / 60;
      const phase = ((sinceSleep % 90) + 90) % 90;
      const nightFrac = sinceSleep / 480;
      const quiet = a < 0.8 && !snoring;
      if (a >= 1) stage = 'light';
      else if (quiet && phase < 35 && nightFrac < 0.55) stage = 'deep';
      else if (quiet && phase >= 70) stage = 'rem';
      else stage = 'light';
    }
    epochs.push({ start, stage, activity: Math.round((a / maxA) * 100) / 100, snoring });
  }
  return epochs;
}

/** 연속으로 조용한 2개 구간이 나오는 첫 지점을 잠든 시각으로 본다. */
function firstAsleepEpoch(activities: number[]): number {
  for (let i = 0; i < activities.length - 1; i++) {
    if (activities[i] < 1.5 && activities[i + 1] < 1.5) return i;
  }
  return 0;
}

/** 수면 점수(0~100): 시간 40 + 효율 25 + 깊은 잠 15 + 코골이 10 + 방해 10. */
export function scoreSleep(s: Omit<SleepSummary, 'score'>): number {
  const hours = s.asleepSec / 3600;
  const durationPts = 40 * Math.max(0, Math.min(1, hours <= 8 ? hours / 7.5 : Math.max(0, 1 - (hours - 9) / 4)));
  const effPts = 25 * Math.max(0, Math.min(1, (s.efficiency - 0.6) / 0.35));
  const deepShare = s.asleepSec > 0 ? s.deepSec / s.asleepSec : 0;
  const deepPts = 15 * Math.max(0, Math.min(1, deepShare / 0.18));
  const snoreShare = s.asleepSec > 0 ? s.snoreSec / s.asleepSec : 0;
  const snorePts = 10 * (1 - Math.min(1, snoreShare / 0.25));
  const disturbPts = 10 * (1 - Math.min(1, (s.noiseCount * 2 + s.movementCount * 0.3) / 12));
  const total = durationPts + effPts + deepPts + snorePts + disturbPts;
  return Math.round(Math.max(0, Math.min(100, total)));
}

/** 한 밤 전체를 분석한다. 30분 미만이면 null. */
export function analyzeNight(rawDb: number[], rawMotion?: number[]): SleepSummary | null {
  const samples = cleanSamples(rawDb);
  if (samples.length < 30 * 60) return null;
  const base = baseline(samples);
  const rel = samples.map((v, i) => v - base[i]);
  const snores = detectSnoring(rel);
  const motion = motionIsUsable(rawMotion) ? rawMotion.slice(0, samples.length) : undefined;
  let others = detectDisturbances(rel, snores);
  if (motion) {
    // 센서가 있으면 뒤척임은 센서 기준으로 세고, 소리로만 잡힌 '뒤척임'은 버린다(이중 집계 방지).
    const motionEvents = detectMotionEvents(motion);
    others = [...others.filter((e) => e.kind === 'noise'), ...motionEvents];
  }
  const events = [...snores, ...others].sort((a, b) => a.start - b.start);
  const epochs = classifyEpochs(rel, events, snores, motion);

  const count = (st: Stage) => epochs.filter((e) => e.stage === st).length * EPOCH_SEC;
  const total = samples.length;
  const firstAsleep = epochs.findIndex((e) => e.stage !== 'awake');
  const latencySec = firstAsleep < 0 ? total : firstAsleep * EPOCH_SEC;
  const awakeSec = Math.min(total, count('awake'));
  const lightSec = count('light');
  const deepSec = count('deep');
  const remSec = count('rem');
  // 마지막 구간이 5분보다 짧을 수 있어 수면 시간은 전체에서 깨어 있던 시간을 뺀다.
  const asleepSec = Math.max(0, total - awakeSec);
  const efficiency = total > 0 ? asleepSec / total : 0;
  const snoreSec = snores.reduce((a, e) => a + (e.end - e.start), 0);

  const partial = {
    totalSec: total,
    asleepSec,
    latencySec,
    awakeSec,
    lightSec,
    deepSec,
    remSec,
    efficiency,
    snoreSec,
    snoreEvents: snores.length,
    movementCount: others.filter((e) => e.kind === 'movement').length,
    noiseCount: others.filter((e) => e.kind === 'noise').length,
    epochs,
    events,
    noiseFloorDb: Math.round(quantile(base, 0.5)),
    usedMotion: !!motion,
  };
  return { ...partial, score: scoreSleep(partial) };
}

/**
 * 얕은 잠 알람: 알람 시간대(목표 시각 전 windowMin분) 안에서
 * 최근 몸을 뒤척였거나 소리로 뒤척임이 잡히면 지금이 얕은 잠이라고 보고 깨운다.
 * 목표 시각이 되면 무조건 깨운다.
 */
export function shouldSmartWake(
  recentRel: number[],
  recentMotion: number[],
  nowMs: number,
  targetMs: number,
  windowMin: number,
): boolean {
  if (nowMs >= targetMs) return true;
  if (nowMs < targetMs - windowMin * 60_000) return false;
  const lastMotion = recentMotion.slice(-120); // 최근 2분
  const motionSec = lastMotion.filter((v) => v >= MOTION_THRESHOLD).length;
  if (motionSec >= 2) return true;
  const lastSound = recentRel.slice(-90);
  return lastSound.filter((v) => v >= 10).length >= 3;
}

export function stageLabel(s: Stage): string {
  return { awake: '깸', light: '얕은 잠', deep: '깊은 잠', rem: '렘수면(추정)' }[s];
}

export function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

export function clock(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 결과에 대한 한 줄 코멘트와 개선 팁. */
export function adviceFor(s: SleepSummary): string[] {
  const tips: string[] = [];
  const asleepH = s.asleepSec / 3600;
  if (asleepH < 6.5) tips.push('수면 시간이 짧았어요. 취침 시각을 30분만 앞당겨 보세요.');
  if (s.latencySec > 40 * 60) tips.push('잠드는 데 오래 걸렸어요. 자기 전 1시간은 화면 밝기를 낮추고 카페인을 피해 보세요.');
  if (s.snoreSec / Math.max(1, s.asleepSec) > 0.1) tips.push('코골이가 꽤 있었어요. 옆으로 누워 자면 줄어드는 경우가 많습니다. 자주 반복되면 진료를 권해요.');
  if (s.noiseCount >= 3) tips.push('주변 소음이 잠을 방해했을 수 있어요. 귀마개나 백색소음을 써 보세요.');
  if (s.deepSec / Math.max(1, s.asleepSec) < 0.1) tips.push('깊은 잠이 적게 추정됐어요. 늦은 시간 운동과 음주는 피하는 게 좋아요.');
  if (tips.length === 0) tips.push('전반적으로 안정적인 밤이었어요. 지금 리듬을 유지해 보세요.');
  return tips;
}
