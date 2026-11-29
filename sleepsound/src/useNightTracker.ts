import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioModule,
  RecordingPresets,
  createAudioPlayer,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { Accelerometer } from 'expo-sensors';
import * as Haptics from 'expo-haptics';
import {
  baseline,
  cleanSamples,
  shouldSmartWake,
} from './analysis';

export type TrackerState = 'idle' | 'tracking' | 'alarm';

export interface LiveInfo {
  db: number;
  motionNow: number;
  elapsedSec: number;
  usingMotion: boolean;
}

export interface TrackerResult {
  startMs: number;
  endMs: number;
  db: number[];
  motion: number[];
  wokeAt: 'smart' | 'target' | 'manual';
}

interface Options {
  targetMs: number | null;
  windowMin: number;
  minElapsedSec: number; // 이만큼 측정한 뒤부터 얕은 잠 알람 판단
  getAlarmSource: () => string | number; // 알람이 울릴 때 쓸 소리를 고른다
  onFinish: (r: TrackerResult) => void;
}

/** 마이크 레벨과 가속도 센서를 1초마다 모으고, 얕은 잠 알람 시점을 판단한다. */
export function useNightTracker({ targetMs, windowMin, minElapsedSec, getAlarmSource, onFinish }: Options) {
  const recorder = useAudioRecorder({ ...RecordingPresets.LOW_QUALITY, isMeteringEnabled: true });
  const [state, setState] = useState<TrackerState>('idle');
  const [live, setLive] = useState<LiveInfo>({ db: -60, motionNow: 0, elapsedSec: 0, usingMotion: false });
  const [error, setError] = useState<string | null>(null);

  const db = useRef<number[]>([]);
  const motion = useRef<number[]>([]);
  const motionAcc = useRef(0);
  const lastMag = useRef<number | null>(null);
  const sensorSeen = useRef(false);
  const startMs = useRef(0);
  const elapsedTotal = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const sub = useRef<{ remove: () => void } | null>(null);
  const player = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const alarmTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const wokeAt = useRef<'smart' | 'target' | 'manual'>('manual');
  const opts = useRef({ targetMs, windowMin, minElapsedSec, getAlarmSource, onFinish });
  opts.current = { targetMs, windowMin, minElapsedSec, getAlarmSource, onFinish };

  const stopSensors = useCallback(async () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    sub.current?.remove();
    sub.current = null;
    try {
      if (recorder.getStatus().isRecording) await recorder.stop();
    } catch {}
  }, [recorder]);

  const stopAlarm = useCallback(() => {
    if (alarmTimer.current) clearInterval(alarmTimer.current);
    alarmTimer.current = null;
    try {
      player.current?.pause();
      player.current?.remove();
    } catch {}
    player.current = null;
  }, []);

  const startAlarm = useCallback(async () => {
    setState('alarm');
    try {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      const p = createAudioPlayer(opts.current.getAlarmSource());
      p.loop = true;
      p.volume = 0.3;
      p.play();
      player.current = p;
      // 아침을 덜 피곤하게: 소리를 천천히 키운다(30초 동안 30% → 100%).
      let step = 0;
      alarmTimer.current = setInterval(() => {
        step++;
        if (player.current) player.current.volume = Math.min(1, 0.3 + step * 0.0233);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      }, 1000);
    } catch {}
  }, []);

  const tick = useCallback(() => {
    const status = recorder.getStatus();
    const level = typeof status.metering === 'number' ? status.metering : -60;
    db.current.push(level);
    // 1초 동안 쌓인 가속도 변화량. 센서가 없으면 0.
    const m = motionAcc.current;
    motionAcc.current = 0;
    motion.current.push(m);
    // 알람 판단에는 최근 데이터만 필요하므로 10분치만 남긴다.
    if (db.current.length > 600) {
      db.current.splice(0, db.current.length - 600);
      motion.current.splice(0, motion.current.length - 600);
    }
    elapsedTotal.current += 1;
    const elapsed = elapsedTotal.current;
    setLive({ db: level, motionNow: m, elapsedSec: elapsed, usingMotion: sensorSeen.current });

    const { targetMs: target, windowMin: win, minElapsedSec: minSec } = opts.current;
    if (target && elapsed >= minSec) {
      const now = Date.now();
      // 최근 5분만 잘라 기준 소음 대비 상대 레벨을 만든다.
      const recent = cleanSamples(db.current.slice(-300));
      const base = baseline(recent, 120);
      const rel = recent.map((v, i) => v - base[i]);
      if (shouldSmartWake(rel, motion.current.slice(-300), now, target, win)) {
        wokeAt.current = now >= target ? 'target' : 'smart';
        stopSensors().then(startAlarm);
      }
    }
  }, [recorder, startAlarm, stopSensors]);

  const start = useCallback(async () => {
    setError(null);
    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setError('마이크 권한이 필요해요. 설정에서 허용해 주세요.');
        return;
      }
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
        allowsBackgroundRecording: true,
        shouldPlayInBackground: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();

      db.current = [];
      motion.current = [];
      elapsedTotal.current = 0;
      motionAcc.current = 0;
      lastMag.current = null;
      sensorSeen.current = false;
      startMs.current = Date.now();
      wokeAt.current = 'manual';

      try {
        if (await Accelerometer.isAvailableAsync()) {
          Accelerometer.setUpdateInterval(100);
          sub.current = Accelerometer.addListener(({ x, y, z }) => {
            const mag = Math.sqrt(x * x + y * y + z * z);
            if (lastMag.current !== null) {
              motionAcc.current += Math.abs(mag - lastMag.current);
              sensorSeen.current = true;
            }
            lastMag.current = mag;
          });
        }
      } catch {}

      timer.current = setInterval(tick, 1000);
      setState('tracking');
    } catch (e) {
      setError(`시작할 수 없어요: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, [recorder, tick]);

  const finish = useCallback(
    async (by?: 'manual') => {
      await stopSensors();
      stopAlarm();
      const result: TrackerResult = {
        startMs: startMs.current,
        endMs: Date.now(),
        db: db.current,
        motion: motion.current,
        wokeAt: by ?? wokeAt.current,
      };
      setState('idle');
      try {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      } catch {}
      opts.current.onFinish(result);
    },
    [stopAlarm, stopSensors],
  );

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      if (alarmTimer.current) clearInterval(alarmTimer.current);
      sub.current?.remove();
    },
    [],
  );

  /** 측정 없이 바로 알람을 울린다(다시 울리기용). */
  const ring = useCallback(() => {
    wokeAt.current = 'target';
    startMs.current = startMs.current || Date.now();
    startAlarm();
  }, [startAlarm]);

  return { state, live, error, start, finish, ring };
}
