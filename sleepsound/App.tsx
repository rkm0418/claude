import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { createAudioPlayer } from 'expo-audio';
import { useNightTracker } from './src/useNightTracker';
import { DEFAULT_SETTINGS, Settings, WARMUP_MIN, loadSettings, nextWakeMs, saveSettings } from './src/storage';
import { clock } from './src/analysis';
import { cancelBackupAlarm, scheduleBackupAlarm } from './src/backup';
import {
  DEFAULT_SOUND_ID,
  SoundItem,
  deleteSoundFile,
  importSounds,
  pickAlarmSource,
  previewSource,
} from './src/sounds';
import { Wheel, ITEM } from './src/Wheel';
import { C } from './src/theme';

const MOON = require('./assets/moon.png');
const pad = (n: number) => String(n).padStart(2, '0');

type Screen = 'home' | 'sound';

export default function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [screen, setScreen] = useState<Screen>('home');
  const [targetMs, setTargetMs] = useState<number | null>(null);
  const [startAt, setStartAt] = useState<number | null>(null); // 이 시각에 마이크·센서 켜기
  const [armed, setArmed] = useState(false);
  const [backupOk, setBackupOk] = useState(true);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  const effWindow = settings.smartOn ? settings.windowMin : 0;

  const tracker = useNightTracker({
    targetMs,
    windowMin: effWindow,
    minElapsedSec: settings.smartOn ? 5 * 60 : 0,
    getAlarmSource: () => pickAlarmSource(settings),
    onFinish: () => {
      setArmed(false);
      setTargetMs(null);
      cancelBackupAlarm(); // 이미 일어났으니 정각 백업은 취소
    },
  });

  const update = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
  };

  const arm = async () => {
    const target = nextWakeMs(Date.now(), settings);
    const lead = settings.smartOn ? effWindow + WARMUP_MIN : 1;
    const at = target - lead * 60_000;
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

  if (tracker.state === 'alarm') return <AlarmScreen onStop={() => tracker.finish()} />;
  if (armed && targetMs) {
    return (
      <ArmedScreen
        targetMs={targetMs}
        listening={tracker.state === 'tracking'}
        usingMotion={tracker.live.usingMotion}
        backupOk={backupOk}
        error={tracker.error}
        keepAwake={settings.keepScreenOn}
        onCancel={() => (tracker.state === 'tracking' ? tracker.finish('manual') : cancel())}
      />
    );
  }
  if (screen === 'sound') {
    return (
      <SafeAreaView style={s.root}>
        <StatusBar style="light" />
        <View style={s.header}>
          <Pressable onPress={() => setScreen('home')} hitSlop={16}>
            <Text style={s.back}>‹</Text>
          </Pressable>
          <Text style={s.headerTitle}>알람 소리</Text>
          <View style={{ width: 28 }} />
        </View>
        <ScrollView contentContainerStyle={s.pad}>
          <SoundPicker settings={settings} update={update} />
        </ScrollView>
      </SafeAreaView>
    );
  }
  return <MoonHome settings={settings} update={update} onSave={arm} onSound={() => setScreen('sound')} />;
}

/* ───────── 홈: 달 → 누르면 달이 투명해지며 기상 시간 설정 ───────── */

function Toggle({ on, onPress }: { on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.toggle, on && s.toggleOn]} accessibilityRole="switch" accessibilityState={{ checked: on }}>
      <View style={[s.knob, on ? s.knobOn : s.knobOff]} />
    </Pressable>
  );
}

function soundSummary(st: Settings): string {
  if (st.soundMode === 'random') return `랜덤 ${st.randomIds.length}개`;
  if (st.fixedId === DEFAULT_SOUND_ID) return '기본 알람음';
  return st.sounds.find((x) => x.id === st.fixedId)?.name ?? '기본 알람음';
}

function MoonHome({ settings, update, onSave, onSound }: {
  settings: Settings; update: (p: Partial<Settings>) => void; onSave: () => void; onSound: () => void;
}) {
  const { width: W } = useWindowDimensions();
  const D = Math.min(W * 0.72, 330);
  const [open, setOpen] = useState(false);
  const p = useRef(new Animated.Value(0)).current; // 0: 달만 보임, 1: 설정 화면
  const ty = useRef(new Animated.Value(0)).current;
  const [areaH, setAreaH] = useState(0);
  const [slotY, setSlotY] = useState(0);
  const dy = areaH > 0 ? areaH / 2 - (slotY + D / 2) : 0; // 달을 화면 가운데로 옮기는 거리
  const placed = useRef(false);

  useEffect(() => {
    if (areaH === 0) return;
    if (!placed.current) {
      ty.setValue(open ? 0 : dy);
      placed.current = true;
      return;
    }
    Animated.parallel([
      Animated.timing(p, { toValue: open ? 1 : 0, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(ty, { toValue: open ? 0 : dy, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [open, dy, areaH]);

  const moonOpacity = p.interpolate({ inputRange: [0, 1], outputRange: [1, 0.28] });
  const scale = p.interpolate({ inputRange: [0, 1], outputRange: [1.18, 1] });

  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="light" />
      <View style={s.area} onLayout={(e) => setAreaH(e.nativeEvent.layout.height)}>
        <Animated.Text style={[s.title, { opacity: p }]}>기상 시간</Animated.Text>
        {open && (
          <Pressable style={s.close} onPress={() => setOpen(false)} hitSlop={16}>
            <Text style={s.closeTxt}>✕</Text>
          </Pressable>
        )}

        <View style={{ height: D, marginTop: 14 }} onLayout={(e) => setSlotY(e.nativeEvent.layout.y)}>
          <Animated.View style={{ width: D, height: D, alignSelf: 'center', transform: [{ translateY: ty }, { scale }] }}>
            <Pressable onPress={() => !open && setOpen(true)} style={[s.circle, { width: D, height: D, borderRadius: D / 2 }]} accessibilityLabel="달, 눌러서 알람 설정">
              <Animated.Image source={MOON} style={[StyleSheet.absoluteFill, { opacity: moonOpacity }]} resizeMode="cover" />
              <Animated.View pointerEvents="none" style={[s.ring, { borderRadius: D / 2, opacity: p }]} />
              <Animated.View style={[s.wheels, { opacity: p }]} pointerEvents={open ? 'auto' : 'none'}>
                <Wheel count={24} value={settings.wakeHour} onChange={(v) => update({ wakeHour: v })} />
                <Text style={s.colon}>:</Text>
                <Wheel count={60} value={settings.wakeMinute} onChange={(v) => update({ wakeMinute: v })} />
              </Animated.View>
            </Pressable>
          </Animated.View>
        </View>

        <Animated.View style={[s.rows, { opacity: p }]} pointerEvents={open ? 'auto' : 'none'}>
          <View style={s.line} />
          <View style={s.rowItem}>
            <Text style={s.rowTxt}>스마트 알람</Text>
            <Toggle on={settings.smartOn} onPress={() => update({ smartOn: !settings.smartOn })} />
          </View>
          {settings.smartOn && (
            <>
              <View style={s.line} />
              <View style={s.rowItem}>
                <Text style={s.rowTxt}>얕은 잠 시간대 · 정각 {settings.windowMin}분 전부터</Text>
                <View style={s.mini}>
                  <Pressable hitSlop={8} onPress={() => update({ windowMin: Math.max(10, settings.windowMin - 5) })}><Text style={s.miniBtn}>−</Text></Pressable>
                  <Pressable hitSlop={8} onPress={() => update({ windowMin: Math.min(60, settings.windowMin + 5) })}><Text style={s.miniBtn}>＋</Text></Pressable>
                </View>
              </View>
            </>
          )}
          <View style={s.line} />
          <Pressable style={s.rowItem} onPress={onSound}>
            <Text style={s.rowTxt}>알람 소리</Text>
            <Text style={s.rowVal}>{soundSummary(settings)}  ›</Text>
          </Pressable>
          <View style={s.line} />
          <View style={s.rowItem}>
            <Text style={s.rowTxt}>화면 계속 켜 두기</Text>
            <Toggle on={settings.keepScreenOn} onPress={() => update({ keepScreenOn: !settings.keepScreenOn })} />
          </View>
          <View style={s.line} />
          <Pressable style={s.save} onPress={onSave}>
            <Text style={s.saveTxt}>저장</Text>
          </Pressable>
          <Text style={s.fine}>
            {settings.smartOn ? '잠든 뒤에도 기기를 켜 두고 충전해 주세요. ' : ''}정각에는 OS 알림 알람이 한 번 더 울려요.
          </Text>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

/* ───────── 대기·감지 중: 작은 달 + 시간 ───────── */

function ArmedScreen(props: {
  targetMs: number; listening: boolean; usingMotion: boolean; backupOk: boolean; error: string | null;
  keepAwake: boolean; onCancel: () => void;
}) {
  const progress = useRef(new Animated.Value(0)).current;
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  useEffect(() => {
    if (props.keepAwake) activateKeepAwakeAsync('armed');
    return () => {
      deactivateKeepAwake('armed');
    };
  }, [props.keepAwake]);

  const startHold = () => {
    progress.setValue(0);
    anim.current = Animated.timing(progress, { toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: false });
    anim.current.start(({ finished }) => finished && props.onCancel());
  };
  const endHold = () => {
    anim.current?.stop();
    progress.setValue(0);
  };

  return (
    <SafeAreaView style={[s.root, s.center]}>
      <StatusBar style="light" />
      <Pressable onPressIn={startHold} onPressOut={endHold} accessibilityLabel="달을 길게 누르면 알람 취소">
        <View style={s.glowOuter}>
          <View style={s.glowInner}>
            <Animated.Image source={MOON} style={s.smallMoon} />
          </View>
        </View>
      </Pressable>
      <Text style={s.armedTime}>{clock(props.targetMs)}</Text>
      <Animated.View style={[s.holdBar, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '40%'] }) }]} />
      <Text style={s.armedHint}>
        {props.listening ? (props.usingMotion ? '소리와 움직임 감지 중' : '소리 감지 중') : '대기 중'} · 달을 길게 누르면 취소
      </Text>
      {!props.backupOk && <Text style={[s.armedHint, { color: C.warn }]}>알림 권한이 없어 정각 백업 알람이 꺼져 있어요.</Text>}
      {props.error && <Text style={[s.armedHint, { color: C.bad }]}>{props.error}</Text>}
    </SafeAreaView>
  );
}

/* ───────── 알람 울림 ───────── */

function AlarmScreen({ onStop }: { onStop: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    activateKeepAwakeAsync('alarm');
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(id);
      deactivateKeepAwake('alarm');
    };
  }, []);
  return (
    <SafeAreaView style={[s.root, s.center]}>
      <StatusBar style="light" />
      <View style={s.glowOuter}>
        <View style={[s.glowInner, { width: 190, height: 190, borderRadius: 95 }]}>
          <Animated.Image source={MOON} style={{ width: 170, height: 170 }} />
        </View>
      </View>
      <Text style={s.alarmTime}>{clock(now)}</Text>
      <Text style={s.alarmSub}>얕은 잠일 때 깨웠어요. 천천히 일어나 보세요.</Text>
      <Pressable style={[s.save, { marginTop: 36, width: 260 }]} onPress={onStop}>
        <Text style={s.saveTxt}>알람 끄기</Text>
      </Pressable>
    </SafeAreaView>
  );
}

/* ───────── 알람 소리 고르기 ───────── */

function SoundPicker({ settings, update }: { settings: Settings; update: (p: Partial<Settings>) => void }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const all: SoundItem[] = useMemo(
    () => [{ id: DEFAULT_SOUND_ID, name: '기본 알람음', uri: '' }, ...settings.sounds],
    [settings.sounds],
  );
  const isRandom = settings.soundMode === 'random';

  const stop = () => {
    try {
      playerRef.current?.pause();
      playerRef.current?.remove();
    } catch {}
    playerRef.current = null;
    setPlaying(null);
  };
  useEffect(() => stop, []);

  const preview = (id: string) => {
    if (playing === id) return stop();
    stop();
    try {
      const pl = createAudioPlayer(previewSource(id, settings));
      pl.play();
      playerRef.current = pl;
      setPlaying(id);
      setTimeout(() => {
        if (playerRef.current === pl) stop();
      }, 8000);
    } catch {
      setMsg('이 소리는 재생할 수 없어요.');
    }
  };

  const add = async () => {
    setMsg(null);
    try {
      const added = await importSounds();
      if (added.length === 0) return;
      update({
        sounds: [...settings.sounds, ...added],
        // 새로 추가한 소리는 랜덤 후보에 자동으로 넣고, 고정 모드에서는 첫 번째를 바로 선택한다.
        randomIds: [...settings.randomIds, ...added.map((a) => a.id)],
        fixedId: settings.fixedId === DEFAULT_SOUND_ID && settings.sounds.length === 0 ? added[0].id : settings.fixedId,
      });
    } catch {
      setMsg('파일을 불러오지 못했어요. 다른 파일로 다시 시도해 주세요.');
    }
  };

  const remove = (item: SoundItem) => {
    stop();
    deleteSoundFile(item);
    const randomIds = settings.randomIds.filter((x) => x !== item.id);
    update({
      sounds: settings.sounds.filter((x) => x.id !== item.id),
      randomIds: randomIds.length ? randomIds : [DEFAULT_SOUND_ID],
      fixedId: settings.fixedId === item.id ? DEFAULT_SOUND_ID : settings.fixedId,
    });
  };

  const toggleRandom = (id: string) => {
    const has = settings.randomIds.includes(id);
    if (has && settings.randomIds.length === 1) return; // 최소 한 개는 남긴다
    update({ randomIds: has ? settings.randomIds.filter((x) => x !== id) : [...settings.randomIds, id] });
  };

  return (
    <View>
      <View style={s.modes}>
        <Pressable style={[s.modeBtn, !isRandom && s.modeOn]} onPress={() => update({ soundMode: 'fixed' })}>
          <Text style={[s.modeTxt, !isRandom && { color: C.onAccent }]}>하나로 고정</Text>
        </Pressable>
        <Pressable style={[s.modeBtn, isRandom && s.modeOn]} onPress={() => update({ soundMode: 'random' })}>
          <Text style={[s.modeTxt, isRandom && { color: C.onAccent }]}>고른 것 중 랜덤</Text>
        </Pressable>
      </View>
      <Text style={s.sub}>
        {isRandom ? `체크한 ${settings.randomIds.length}개 중에서 알람이 울릴 때마다 무작위로 골라요.` : '선택한 소리 하나로 항상 울려요.'}
      </Text>
      {all.map((item) => {
        const selected = isRandom ? settings.randomIds.includes(item.id) : settings.fixedId === item.id;
        return (
          <View key={item.id} style={s.soundRow}>
            <Pressable style={s.soundMain} onPress={() => (isRandom ? toggleRandom(item.id) : update({ fixedId: item.id }))}>
              <View style={[isRandom ? s.check : s.radio, selected && s.selOn]}>
                {selected && <Text style={s.checkMark}>{isRandom ? '✓' : '●'}</Text>}
              </View>
              <Text style={s.soundName} numberOfLines={1}>{item.name}</Text>
            </Pressable>
            <Pressable style={s.iconBtn} onPress={() => preview(item.id)}>
              <Text style={s.iconTxt}>{playing === item.id ? '■' : '▶'}</Text>
            </Pressable>
            {item.id !== DEFAULT_SOUND_ID && (
              <Pressable style={s.iconBtn} onPress={() => remove(item)}>
                <Text style={[s.iconTxt, { color: C.bad }]}>✕</Text>
              </Pressable>
            )}
          </View>
        );
      })}
      <Pressable style={s.addBtn} onPress={add}>
        <Text style={s.addTxt}>＋ 기기에서 소리 추가</Text>
      </Pressable>
      {msg && <Text style={[s.sub, { color: C.bad }]}>{msg}</Text>}
      <Text style={[s.sub, { fontSize: 12, marginTop: 14 }]}>
        정각 백업 알림은 앱이 꺼져도 울려야 해서 기기 기본 알림음을 써요.
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  pad: { padding: 20, paddingBottom: 60, width: '100%', maxWidth: 560, alignSelf: 'center' },
  area: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 22 },
  title: { color: C.text, fontSize: 20, fontWeight: '700', textAlign: 'center', marginTop: 14 },
  close: { position: 'absolute', right: 22, top: 14 },
  closeTxt: { color: C.sub, fontSize: 20 },
  circle: { alignSelf: 'center', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' },
  ring: { ...StyleSheet.absoluteFill, borderWidth: 2, borderColor: '#fff' },
  wheels: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  colon: { color: C.text, fontSize: 30, fontWeight: '700', marginTop: -4 },
  rows: { marginTop: 4 },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: '#555' },
  rowItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 15, gap: 12 },
  rowTxt: { color: C.text, fontSize: 16, flexShrink: 1 },
  rowVal: { color: C.sub, fontSize: 15 },
  mini: { flexDirection: 'row', gap: 22 },
  miniBtn: { color: C.text, fontSize: 24 },
  toggle: { width: 52, height: 30, borderRadius: 15, backgroundColor: '#3a3a3c', padding: 3, justifyContent: 'center' },
  toggleOn: { backgroundColor: '#fff' },
  knob: { width: 24, height: 24, borderRadius: 12 },
  knobOn: { backgroundColor: '#000', alignSelf: 'flex-end' },
  knobOff: { backgroundColor: '#8e8e93', alignSelf: 'flex-start' },
  save: { backgroundColor: '#fff', borderRadius: 999, paddingVertical: 19, alignItems: 'center', marginTop: 16 },
  saveTxt: { color: '#000', fontSize: 19, fontWeight: '800' },
  fine: { color: C.sub, fontSize: 12, textAlign: 'center', marginTop: 12, lineHeight: 18 },
  // 대기 화면
  glowOuter: { padding: 26, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.05)' },
  glowInner: { width: 130, height: 130, borderRadius: 65, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  smallMoon: { width: 110, height: 110 },
  armedTime: { color: '#9a9a9f', fontSize: 28, marginTop: 30, fontVariant: ['tabular-nums'] },
  holdBar: { height: 3, backgroundColor: '#fff', marginTop: 24, alignSelf: 'flex-start', marginLeft: '30%', borderRadius: 2 },
  armedHint: { color: '#5a5a5f', fontSize: 12, marginTop: 12, textAlign: 'center' },
  alarmTime: { color: C.text, fontSize: 64, fontWeight: '200', marginTop: 26, fontVariant: ['tabular-nums'] },
  alarmSub: { color: C.sub, fontSize: 15, marginTop: 6, textAlign: 'center' },
  // 소리 화면
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 },
  back: { color: C.text, fontSize: 34, width: 28, lineHeight: 34 },
  headerTitle: { color: C.text, fontSize: 18, fontWeight: '700' },
  modes: { flexDirection: 'row', gap: 8 },
  modeBtn: { flex: 1, paddingVertical: 13, borderRadius: 12, backgroundColor: C.card2, alignItems: 'center' },
  modeOn: { backgroundColor: C.accent },
  modeTxt: { color: C.sub, fontWeight: '700', fontSize: 14 },
  sub: { color: C.sub, fontSize: 14, lineHeight: 20, marginTop: 10 },
  soundRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 6 },
  soundMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  soundName: { flex: 1, color: C.text, fontSize: 16 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.sub, alignItems: 'center', justifyContent: 'center' },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: C.sub, alignItems: 'center', justifyContent: 'center' },
  selOn: { borderColor: C.accent, backgroundColor: C.accent },
  checkMark: { color: C.onAccent, fontSize: 12, fontWeight: '800' },
  iconBtn: { width: 40, height: 40, borderRadius: 10, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
  iconTxt: { color: C.text, fontSize: 14 },
  addBtn: { backgroundColor: C.card2, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 18 },
  addTxt: { color: C.text, fontSize: 15, fontWeight: '700' },
});
