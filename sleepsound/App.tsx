import React, { useEffect, useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { activateKeepAwakeAsync, deactivateKeepAwake, useKeepAwake } from 'expo-keep-awake';
import { useNightTracker } from './src/useNightTracker';
import { DEFAULT_SETTINGS, Settings, WARMUP_MIN, loadSettings, nextWakeMs, saveSettings } from './src/storage';
import { clock } from './src/analysis';
import { cancelBackupAlarm, scheduleBackupAlarm } from './src/backup';
import { C } from './src/theme';

const pad = (n: number) => String(n).padStart(2, '0');

export default function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [targetMs, setTargetMs] = useState<number | null>(null);
  const [startAt, setStartAt] = useState<number | null>(null); // 이 시각에 마이크·센서 켜기
  const [armed, setArmed] = useState(false);
  const [backupOk, setBackupOk] = useState(true);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  const tracker = useNightTracker({
    targetMs,
    windowMin: settings.windowMin,
    minElapsedSec: 5 * 60,
    onFinish: () => {
      setArmed(false);
      setTargetMs(null);
      cancelBackupAlarm(); // 얕은 잠에 이미 일어났으니 정각 백업은 취소
    },
  });

  const update = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
  };

  const arm = async () => {
    const target = nextWakeMs(Date.now(), settings);
    const at = target - (settings.windowMin + WARMUP_MIN) * 60_000;
    setTargetMs(target);
    setArmed(true);
    setBackupOk(await scheduleBackupAlarm(target));
    if (at > Date.now() + 5_000) setStartAt(at);
    else await tracker.start();
  };

  const cancel = () => {
    cancelBackupAlarm();
    setStartAt(null);
    setArmed(false);
    setTargetMs(null);
  };

  // 대기 중이면 시작 시각에 측정을 시작한다.
  useEffect(() => {
    if (startAt === null) return;
    const id = setInterval(() => {
      if (Date.now() >= startAt) {
        setStartAt(null);
        tracker.start();
      }
    }, 5_000);
    return () => clearInterval(id);
  }, [startAt, tracker.start]);

  if (tracker.state === 'alarm') {
    return <Alarm onStop={() => tracker.finish()} />;
  }
  if (armed) {
    return (
      <Armed
        targetMs={targetMs!}
        windowMin={settings.windowMin}
        listening={tracker.state === 'tracking'}
        usingMotion={tracker.live.usingMotion}
        db={tracker.live.db}
        error={tracker.error}
        backupOk={backupOk}
        keepAwake={settings.keepScreenOn}
        onCancel={() => (tracker.state === 'tracking' ? tracker.finish('manual') : cancel())}
      />
    );
  }

  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="light" />
      <View style={s.wrap}>
        <Text style={s.h1}>얕은 잠에 깨워 드려요</Text>
        <Text style={s.sub}>
          설정한 시각 {settings.windowMin}분 전부터 소리와 움직임으로 얕은 잠을 찾아 먼저 깨워요. 못 찾으면 정각에 울려요.
        </Text>

        <View style={s.card}>
          <Text style={s.label}>기상 시각</Text>
          <View style={s.row}>
            <Stepper value={settings.wakeHour} min={0} max={23} onChange={(v) => update({ wakeHour: v })} />
            <Text style={s.colon}>:</Text>
            <Stepper value={settings.wakeMinute} min={0} max={55} step={5} onChange={(v) => update({ wakeMinute: v })} />
          </View>
          <Text style={[s.label, { marginTop: 20 }]}>얕은 잠 알람 시간대 (정각 몇 분 전부터)</Text>
          <View style={s.row}>
            <Stepper value={settings.windowMin} min={10} max={60} step={5} unit="분" onChange={(v) => update({ windowMin: v })} />
          </View>
        </View>

        <View style={s.card}>
          <View style={s.rowBetween}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[s.label, { color: C.text, fontWeight: '700' }]}>화면 계속 켜 두기</Text>
              <Text style={s.sub}>끄면 화면이 꺼져도 측정해요. 개발 빌드(앱 설치본)에서만 안정적이고, Expo Go에서는 켜 두세요.</Text>
            </View>
            <Pressable onPress={() => update({ keepScreenOn: !settings.keepScreenOn })} style={[s.toggle, settings.keepScreenOn && { backgroundColor: C.accent }]}>
              <View style={[s.knob, settings.keepScreenOn && { alignSelf: 'flex-end' }]} />
            </Pressable>
          </View>
        </View>

        <View style={s.card}>
          <Text style={s.tip}>• 태블릿/폰을 <Text style={s.b}>매트리스 위 몸 가까이</Text>에 두면 뒤척임을 더 잘 잡아요. 협탁 위면 소리만 써요.</Text>
          <Text style={s.tip}>• <Text style={s.b}>충전기를 꽂고</Text>, 앱을 켜 둔 채로 주무세요. 앱을 닫으면 알람이 울리지 않아요.</Text>
          <Text style={s.tip}>• 정각에는 OS 알림 알람이 자동으로 한 번 더 울려요(앱이 꺼져도).</Text>
          <Text style={s.tip}>• 마이크는 알람 시간대 직전에만 켜지고, 소리는 저장·전송하지 않아요.</Text>
        </View>

        <Pressable style={s.btn} onPress={arm}>
          <Text style={s.btnTxt}>알람 켜기</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function Stepper({ value, onChange, min, max, step = 1, unit = '' }: {
  value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string;
}) {
  return (
    <View style={s.stepRow}>
      <Pressable style={s.stepBtn} onPress={() => onChange(value - step < min ? max : value - step)}>
        <Text style={s.stepTxt}>−</Text>
      </Pressable>
      <Text style={s.stepVal}>{pad(value)}{unit}</Text>
      <Pressable style={s.stepBtn} onPress={() => onChange(value + step > max ? min : value + step)}>
        <Text style={s.stepTxt}>＋</Text>
      </Pressable>
    </View>
  );
}

function Armed(props: {
  targetMs: number; windowMin: number; listening: boolean; usingMotion: boolean;
  db: number; error: string | null; backupOk: boolean; keepAwake: boolean; onCancel: () => void;
}) {
  useEffect(() => {
    if (props.keepAwake) activateKeepAwakeAsync('armed');
    return () => {
      deactivateKeepAwake('armed');
    };
  }, [props.keepAwake]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const level = Math.max(0, Math.min(1, (props.db + 70) / 60));
  return (
    <SafeAreaView style={[s.root, { backgroundColor: '#05070f', justifyContent: 'center', padding: 24 }]}>
      <StatusBar style="light" />
      <Text style={[s.bigClock, { opacity: 0.55 }]}>{clock(now)}</Text>
      <Text style={[s.sub, { textAlign: 'center' }]}>
        {clock(props.targetMs - props.windowMin * 60_000)} ~ {clock(props.targetMs)} 사이 얕은 잠에 깨워요
      </Text>
      <Text style={[s.sub, { textAlign: 'center', marginTop: 6 }]}>
        {props.listening
          ? props.usingMotion ? '지금 소리 + 움직임 감지 중' : '지금 소리만 감지 중 (움직임 센서 없음)'
          : '대기 중 · 마이크와 센서는 꺼져 있어요'}
      </Text>
      {props.listening && (
        <View style={s.meter}>
          <View style={[s.meterFill, { width: `${level * 100}%` }]} />
        </View>
      )}
      {!props.backupOk && <Text style={[s.sub, { color: C.warn, textAlign: 'center', marginTop: 8 }]}>알림 권한이 없어 정각 백업 알람이 꺼져 있어요. 설정에서 알림을 허용해 주세요.</Text>}
      {props.error && <Text style={[s.sub, { color: C.bad, textAlign: 'center' }]}>{props.error}</Text>}
      <Pressable style={[s.btn, { backgroundColor: C.card2, marginTop: 48 }]} onLongPress={props.onCancel} delayLongPress={1500}>
        <Text style={s.btnTxt}>길게 눌러 알람 취소</Text>
      </Pressable>
    </SafeAreaView>
  );
}

function Alarm({ onStop }: { onStop: () => void }) {
  useKeepAwake();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <SafeAreaView style={[s.root, { backgroundColor: '#1b2a52', justifyContent: 'center', padding: 24 }]}>
      <StatusBar style="light" />
      <Text style={s.bigClock}>{clock(now)}</Text>
      <Text style={[s.h1, { textAlign: 'center' }]}>좋은 아침이에요 ☀️</Text>
      <Text style={[s.sub, { textAlign: 'center', marginBottom: 32 }]}>
        얕은 잠일 때 깨웠어요. 천천히 일어나 보세요.
      </Text>
      <Pressable style={s.btn} onPress={onStop}>
        <Text style={s.btnTxt}>알람 끄기</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  wrap: { padding: 24, width: '100%', maxWidth: 560, alignSelf: 'center' }, // 태블릿에서 너무 넓어지지 않게
  h1: { color: C.text, fontSize: 28, fontWeight: '800', marginBottom: 8, marginTop: 24 },
  sub: { color: C.sub, fontSize: 15, lineHeight: 22 },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 20, marginTop: 18 },
  label: { color: C.sub, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 12 },
  stepRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.card2, borderRadius: 12, padding: 6 },
  stepBtn: { width: 48, height: 48, borderRadius: 10, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  stepTxt: { color: C.text, fontSize: 22 },
  stepVal: { color: C.text, fontSize: 28, fontWeight: '700' },
  colon: { color: C.text, fontSize: 30 },
  tip: { color: C.sub, fontSize: 14, lineHeight: 22, marginTop: 4 },
  b: { color: C.text, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggle: { width: 52, height: 30, borderRadius: 15, backgroundColor: C.card2, padding: 3, justifyContent: 'center' },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', alignSelf: 'flex-start' },
  btn: { backgroundColor: C.accent, borderRadius: 16, paddingVertical: 20, alignItems: 'center', marginTop: 24 },
  btnTxt: { color: '#fff', fontSize: 19, fontWeight: '800' },
  bigClock: { color: C.text, fontSize: 80, fontWeight: '200', textAlign: 'center', marginBottom: 8 },
  meter: { height: 6, borderRadius: 3, backgroundColor: C.card2, marginVertical: 24, overflow: 'hidden' },
  meterFill: { height: 6, backgroundColor: C.accent },
});
