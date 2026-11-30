import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useNightTracker } from './src/useNightTracker';
import {
  DEFAULT_SETTINGS,
  RERING_INTERVAL_MIN,
  Settings,
  WARMUP_MIN,
  loadSettings,
  saveSettings,
} from './src/storage';
import {
  DAY_LABELS,
  DAY_VALUES,
  Occurrence,
  SLOT_MAX,
  SLOT_MIN,
  SMART_WINDOW_MIN,
  allSlots,
  daysSummary,
  occurrences,
  codeMatches,
  generateCode,
  slotLabel,
  to12,
  to24,
} from './src/schedule';
import { clock } from './src/analysis';
import {
  cancelAlarmNotificationAt,
  cancelEverything,
  cancelReRings,
  scheduleReRing,
  syncAlarmNotifications,
} from './src/backup';
import { DEFAULT_SOUND_ID, pickAlarmSource } from './src/sounds';
import { SoundPicker } from './src/SoundPicker';
import { Wheel, ITEM } from './src/Wheel';
import { C } from './src/theme';

const MOON = require('./assets/moon.png');
const pad = (n: number) => String(n).padStart(2, '0');

export default function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [page, setPage] = useState<'home' | 'sound'>('home');
  const [armed, setArmed] = useState(false);
  const [current, setCurrent] = useState<Occurrence | null>(null);
  const [startAt, setStartAt] = useState<number | null>(null); // 이 시각에 마이크·센서 켜기
  const [reRingAt, setReRingAt] = useState<number | null>(null);
  const [reLeft, setReLeft] = useState(0);
  const [backupOk, setBackupOk] = useState(true);
  const [ringIsAgain, setRingIsAgain] = useState(false);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const currentRef = useRef<Occurrence | null>(null);
  currentRef.current = current;
  const seq = useRef<{ left: number } | null>(null); // 다시 울리기 진행 상태
  const cancelling = useRef(false);
  const finishRef = useRef<() => void>(() => {});

  const update = useCallback((patch: Partial<Settings>) => {
    const next = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    saveSettings(next);
  }, []);

  const tracker = useNightTracker({
    targetMs: current?.ms ?? null,
    windowMin: current?.smart ? SMART_WINDOW_MIN : 0,
    minElapsedSec: current?.smart ? 5 * 60 : 0,
    getAlarmSource: () => pickAlarmSource(settingsRef.current),
    onFinish: () => finishRef.current(),
  });

  const disarm = useCallback(async () => {
    seq.current = null;
    setReRingAt(null);
    setStartAt(null);
    setArmed(false);
    setCurrent(null);
    update({ armedOn: false });
    await cancelEverything();
  }, [update]);

  /** afterMs 이후의 가장 가까운 알람을 대기시킨다. 남은 알람이 없으면 알람을 끈다. */
  const armFrom = useCallback(
    async (afterMs: number) => {
      const occ = occurrences(Date.now(), settingsRef.current).filter((o) => o.ms > afterMs);
      if (occ.length === 0) {
        await disarm();
        return;
      }
      const next = occ[0];
      setCurrent(next);
      setArmed(true);
      update({ armedOn: true });
      setBackupOk(await syncAlarmNotifications(occ.map((o) => o.ms)));
      // 스마트: 시간대 시작 15분 전부터 측정. 일반 알람: 정각 1분 전부터 대기(정각에 앱에서 울리기 위해).
      const at = next.smart ? next.windowStartMs - WARMUP_MIN * 60_000 : next.ms - 60_000;
      if (at > Date.now() + 5_000) setStartAt(at);
      else {
        setStartAt(null);
        await tracker.start();
      }
    },
    [disarm, tracker.start, update],
  );

  // 알람을 끈 뒤: 다시 울리기가 남았으면 10분 뒤로 예약하고, 아니면 다음 알람을 대기시킨다.
  finishRef.current = () => {
    if (cancelling.current) {
      cancelling.current = false;
      return;
    }
    const cur = currentRef.current;
    if (cur) cancelAlarmNotificationAt(cur.ms);
    const st = settingsRef.current;
    if (st.reRingOn) {
      if (!seq.current) seq.current = { left: st.reRingCount };
      if (seq.current.left > 0) {
        seq.current.left -= 1;
        const at = Date.now() + RERING_INTERVAL_MIN * 60_000;
        setReLeft(seq.current.left + 1);
        setReRingAt(at);
        setRingIsAgain(true);
        scheduleReRing(at);
        return;
      }
    }
    seq.current = null;
    setRingIsAgain(false);
    armFrom(cur?.ms ?? Date.now());
  };

  const cancelAll = async () => {
    cancelling.current = tracker.state !== 'idle';
    if (tracker.state !== 'idle') await tracker.finish('manual');
    await disarm();
  };

  const cancelReRing = async () => {
    const cur = currentRef.current;
    seq.current = null;
    setReRingAt(null);
    setRingIsAgain(false);
    await cancelReRings();
    armFrom(cur?.ms ?? Date.now());
  };

  const save = () => {
    update({ armedOn: true });
    armFrom(0);
  };

  useEffect(() => {
    loadSettings().then((s) => {
      settingsRef.current = s;
      setSettings(s);
      setLoaded(true);
    });
  }, []);
  // 앱을 다시 열면 켜져 있던 알람을 이어서 대기시킨다.
  useEffect(() => {
    if (loaded && settingsRef.current.armedOn) armFrom(0);
  }, [loaded]);

  // 측정 시작 시각을 기다리는 중이면 그 시각에 시작한다.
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

  // 다시 울릴 시각이 되면 바로 울린다.
  useEffect(() => {
    if (reRingAt === null) return;
    const id = setInterval(() => {
      if (Date.now() >= reRingAt) {
        setReRingAt(null);
        tracker.ring();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [reRingAt, tracker.ring]);

  if (tracker.state === 'alarm') {
    return (
      <AlarmScreen
        guard={settings.guardOn}
        again={ringIsAgain}
        onStop={() => tracker.finish()}
      />
    );
  }
  if (armed && reRingAt !== null) {
    return <PendingScreen at={reRingAt} left={reLeft} onCancel={cancelReRing} />;
  }
  if (armed && current) {
    return (
      <ArmedScreen
        occ={current}
        days={settings.days}
        listening={tracker.state === 'tracking'}
        usingMotion={tracker.live.usingMotion}
        backupOk={backupOk}
        error={tracker.error}
        onCancel={cancelAll}
      />
    );
  }
  if (page === 'sound') {
    return (
      <SafeAreaView style={s.root}>
        <StatusBar style="light" />
        <View style={s.header}>
          <Pressable onPress={() => setPage('home')} hitSlop={16}>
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
  return <MoonHome settings={settings} update={update} onSave={save} onSound={() => setPage('sound')} />;
}

/* ───────── 공통 부품 ───────── */

function Toggle({ on, onPress }: { on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.toggle, on && s.toggleOn]} accessibilityRole="switch" accessibilityState={{ checked: on }}>
      <View style={[s.knob, on ? s.knobOn : s.knobOff]} />
    </Pressable>
  );
}

function Row({ label, right, onPress }: { label: string; right: React.ReactNode; onPress?: () => void }) {
  const body = (
    <>
      <Text style={s.rowTxt}>{label}</Text>
      {right}
    </>
  );
  return onPress ? (
    <Pressable style={s.rowItem} onPress={onPress}>{body}</Pressable>
  ) : (
    <View style={s.rowItem}>{body}</View>
  );
}

function soundSummary(st: Settings): string {
  if (st.soundMode === 'random') return `랜덤 ${st.randomIds.length}개`;
  if (st.fixedId === DEFAULT_SOUND_ID) return '기본 알람음';
  return st.sounds.find((x) => x.id === st.fixedId)?.name ?? '기본 알람음';
}

function smartHint(h: number): string {
  const { pm, h12 } = to12(h);
  return `${pm ? '오후' : '오전'} ${h12}시대(${pad(h)}:00~${pad((h + 1) % 24)}:00)에 얕은 잠을 분석해 깨워요. 못 찾으면 ${pad((h + 1) % 24)}:00 정각에 울려요.`;
}

/* ───────── 홈: 달 → 누르면 달이 투명해지며 설정 ───────── */

function MoonHome({ settings, update, onSave, onSound }: {
  settings: Settings; update: (p: Partial<Settings>) => void; onSave: () => void; onSound: () => void;
}) {
  const { width: W } = useWindowDimensions();
  const D = Math.min(W * 0.7, 300);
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

  const { pm, h12 } = to12(settings.smartHour);
  const slots = allSlots();
  const toggleSlot = (m: number) =>
    update({ manualSlots: settings.manualSlots.includes(m) ? settings.manualSlots.filter((x) => x !== m) : [...settings.manualSlots, m].sort((a, b) => a - b) });
  const toggleDay = (v: number) =>
    update({ days: settings.days.includes(v) ? settings.days.filter((x) => x !== v) : [...settings.days, v] });
  const canSave = settings.smartOn || settings.manualSlots.length > 0;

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

        <View style={{ height: D, marginTop: 12 }} onLayout={(e) => setSlotY(e.nativeEvent.layout.y)}>
          <Animated.View style={{ width: D, height: D, alignSelf: 'center', transform: [{ translateY: ty }, { scale }] }}>
            <Pressable onPress={() => !open && setOpen(true)} style={[s.circle, { width: D, height: D, borderRadius: D / 2 }]} accessibilityLabel="달, 눌러서 알람 설정">
              <Animated.Image source={MOON} style={[StyleSheet.absoluteFill, { opacity: moonOpacity }]} resizeMode="cover" />
              <Animated.View pointerEvents="none" style={[s.ring, { borderRadius: D / 2, opacity: p }]} />
              <Animated.View style={[s.wheels, { opacity: p }]} pointerEvents={open ? 'auto' : 'none'}>
                {settings.smartOn ? (
                  <>
                    <Wheel values={[0, 1]} value={pm} width={70} format={(v) => (v ? '오후' : '오전')} onChange={(v) => update({ smartHour: to24(v as 0 | 1, h12) })} />
                    <Wheel loop values={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]} value={h12} width={64} format={(v) => String(v)} onChange={(v) => update({ smartHour: to24(pm as 0 | 1, v) })} />
                    <Text style={s.unit}>시</Text>
                  </>
                ) : (
                  <View style={{ alignItems: 'center' }}>
                    <Text style={s.countBig}>{settings.manualSlots.length}</Text>
                    <Text style={s.countSub}>개 선택</Text>
                    <Text style={[s.countSub, { marginTop: 6 }]}>아래에서 시간을 골라요</Text>
                  </View>
                )}
              </Animated.View>
            </Pressable>
          </Animated.View>
        </View>

        <Animated.View style={{ flex: 1, opacity: p, marginTop: 10 }} pointerEvents={open ? 'auto' : 'none'}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
            <View style={s.card}>
              <Row label="스마트 알람" right={<Toggle on={settings.smartOn} onPress={() => update({ smartOn: !settings.smartOn })} />} />
              {settings.smartOn ? (
                <Text style={s.hint}>{smartHint(settings.smartHour)}</Text>
              ) : (
                <View>
                  <Text style={s.hint}>
                    {slotLabel(SLOT_MIN)}~{slotLabel(SLOT_MAX)} · 10분 단위 · 원하는 시간을 여러 개 켤 수 있어요.
                  </Text>
                  <View style={s.grid}>
                    {slots.map((m) => {
                      const on = settings.manualSlots.includes(m);
                      return (
                        <Pressable key={m} onPress={() => toggleSlot(m)} style={[s.chip, on && s.chipOn]}>
                          <Text style={[s.chipTxt, on && s.chipTxtOn]}>{slotLabel(m)}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>

            <View style={s.card}>
              <Text style={s.sec}>{daysSummary(settings.days)}</Text>
              <View style={s.days}>
                {DAY_LABELS.map((lb, i) => {
                  const on = settings.days.includes(DAY_VALUES[i]);
                  return (
                    <Pressable key={lb} onPress={() => toggleDay(DAY_VALUES[i])} style={[s.day, on && s.dayOn]}>
                      <Text style={[s.dayTxt, on && s.dayTxtOn]}>{lb}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={s.card}>
              <Row label="알람 소리" onPress={onSound} right={<Text style={s.rowVal}>{soundSummary(settings)}  ›</Text>} />
              <View style={s.sep} />
              <Row label="수면 방지" right={<Toggle on={settings.guardOn} onPress={() => update({ guardOn: !settings.guardOn })} />} />
              {settings.guardOn && (
                <Text style={s.hint}>
                  알람이 울릴 때마다 영문·숫자·특수문자가 섞인 무작위 10자리가 나와요. 똑같이 입력해야 알람이 꺼져요.
                </Text>
              )}
              <View style={s.sep} />
              <Row label={`${RERING_INTERVAL_MIN}분 간격으로 다시 울리기`} right={<Toggle on={settings.reRingOn} onPress={() => update({ reRingOn: !settings.reRingOn })} />} />
              {settings.reRingOn && (
                <View style={[s.rowItem, { paddingTop: 0 }]}>
                  <Text style={[s.hint, { paddingBottom: 0 }]}>끈 뒤에 다시 울리는 횟수</Text>
                  <View style={s.mini}>
                    <Pressable hitSlop={8} onPress={() => update({ reRingCount: Math.max(1, settings.reRingCount - 1) })}><Text style={s.miniBtn}>−</Text></Pressable>
                    <Text style={s.miniVal}>{settings.reRingCount}회</Text>
                    <Pressable hitSlop={8} onPress={() => update({ reRingCount: Math.min(5, settings.reRingCount + 1) })}><Text style={s.miniBtn}>＋</Text></Pressable>
                  </View>
                </View>
              )}
            </View>
            <Text style={s.fine}>화면을 꺼 두고 주무세요. 충전기를 꽂아 두면 좋아요. 정각에는 OS 알림 알람이 한 번 더 울려요.</Text>
          </ScrollView>
          <View style={s.bar}>
            <Pressable style={s.barBtn} onPress={() => setOpen(false)}>
              <Text style={s.barTxt}>취소</Text>
            </Pressable>
            <View style={s.barDiv} />
            <Pressable style={s.barBtn} disabled={!canSave} onPress={onSave}>
              <Text style={[s.barTxt, { fontWeight: '800' }, !canSave && { opacity: 0.35 }]}>저장</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

/* ───────── 달을 길게 눌러 취소 ───────── */

function HoldMoon({ size, onDone, children }: { size: number; onDone: () => void; children?: React.ReactNode }) {
  const progress = useRef(new Animated.Value(0)).current;
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const start = () => {
    progress.setValue(0);
    anim.current = Animated.timing(progress, { toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: false });
    anim.current.start(({ finished }) => finished && onDone());
  };
  const end = () => {
    anim.current?.stop();
    progress.setValue(0);
  };
  return (
    <View style={{ alignItems: 'center' }}>
      <Pressable onPressIn={start} onPressOut={end} accessibilityLabel="달을 길게 누르면 취소">
        <View style={s.glowOuter}>
          <View style={[s.glowInner, { width: size + 20, height: size + 20, borderRadius: (size + 20) / 2 }]}>
            <Animated.Image source={MOON} style={{ width: size, height: size }} />
          </View>
        </View>
      </Pressable>
      {children}
      <Animated.View style={[s.holdBar, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
    </View>
  );
}

function ArmedScreen(props: {
  occ: Occurrence; days: number[]; listening: boolean; usingMotion: boolean; backupOk: boolean; error: string | null; onCancel: () => void;
}) {
  const label = props.occ.smart ? `${clock(props.occ.windowStartMs)} ~ ${clock(props.occ.ms)}` : clock(props.occ.ms);
  return (
    <SafeAreaView style={[s.root, s.center]}>
      <StatusBar style="light" />
      <HoldMoon size={110} onDone={props.onCancel}>
        <Text style={s.armedTime}>{label}</Text>
      </HoldMoon>
      <Text style={s.armedHint}>
        {props.occ.smart ? (props.listening ? (props.usingMotion ? '소리와 움직임 감지 중' : '소리 감지 중') : '대기 중') : '대기 중'} · {daysSummary(props.days)}
      </Text>
      <Text style={s.armedHint}>달을 길게 누르면 알람이 취소돼요</Text>
      {!props.backupOk && <Text style={[s.armedHint, { color: C.warn }]}>알림 권한이 없어 OS 백업 알람이 꺼져 있어요.</Text>}
      {props.error && <Text style={[s.armedHint, { color: C.bad }]}>{props.error}</Text>}
    </SafeAreaView>
  );
}

function PendingScreen({ at, left, onCancel }: { at: number; left: number; onCancel: () => void }) {
  return (
    <SafeAreaView style={[s.root, s.center]}>
      <StatusBar style="light" />
      <HoldMoon size={110} onDone={onCancel}>
        <Text style={s.armedTime}>{clock(at)}</Text>
      </HoldMoon>
      <Text style={s.armedHint}>다시 울려요 · 남은 {left}회</Text>
      <Text style={s.armedHint}>달을 길게 누르면 다시 울리기를 그만해요</Text>
    </SafeAreaView>
  );
}

/* ───────── 알람 울림 ───────── */

function AlarmScreen({ guard, again, onStop }: { guard: boolean; again: boolean; onStop: () => void }) {
  const [now, setNow] = useState(Date.now());
  const [text, setText] = useState('');
  const [code] = useState(() => (guard ? generateCode() : '')); // 울릴 때마다 새로 만든다
  const ok = !guard || codeMatches(text, code);
  const wrong = guard && text.trim().length >= code.length && !ok;
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={[s.root, s.center]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.glowOuter}>
          <View style={[s.glowInner, { width: 190, height: 190, borderRadius: 95 }]}>
            <Animated.Image source={MOON} style={{ width: 170, height: 170 }} />
          </View>
        </View>
        <Text style={s.alarmTime}>{clock(now)}</Text>
        <Text style={s.alarmSub}>{again ? '다시 울리는 알람이에요. 일어나 주세요.' : '일어날 시간이에요. 천천히 일어나 보세요.'}</Text>
        {guard && (
          <View style={{ width: '100%', maxWidth: 360, marginTop: 22 }}>
            <Text style={s.alarmSub}>수면 방지 · 아래 10자리를 똑같이 입력하면 꺼져요</Text>
            <Text style={s.code} selectable={false}>{code}</Text>
            <TextInput
              style={s.input}
              value={text}
              onChangeText={setText}
              placeholder="여기에 입력"
              placeholderTextColor="#666"
              autoCorrect={false}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              contextMenuHidden
              maxLength={code.length + 2}
              returnKeyType="done"
            />
            {wrong && <Text style={[s.alarmSub, { color: C.bad, marginTop: 8 }]}>다르게 입력됐어요. 다시 확인해 주세요.</Text>}
          </View>
        )}
        <Pressable style={[s.save, { marginTop: 26, width: 260 }, !ok && { opacity: 0.3 }]} disabled={!ok} onPress={onStop}>
          <Text style={s.saveTxt}>알람 끄기</Text>
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  pad: { padding: 20, paddingBottom: 60, width: '100%', maxWidth: 560, alignSelf: 'center' },
  area: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 22 },
  title: { color: C.text, fontSize: 20, fontWeight: '700', textAlign: 'center', marginTop: 12 },
  close: { position: 'absolute', right: 22, top: 12 },
  closeTxt: { color: C.sub, fontSize: 20 },
  circle: { alignSelf: 'center', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' },
  ring: { ...StyleSheet.absoluteFill, borderWidth: 2, borderColor: '#fff' },
  wheels: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  unit: { color: C.text, fontSize: 20, fontWeight: '700' },
  countBig: { color: C.text, fontSize: 56, fontWeight: '700' },
  countSub: { color: C.text, fontSize: 15 },
  card: { backgroundColor: '#1c1c1e', borderRadius: 22, paddingHorizontal: 18, marginBottom: 10 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: '#3a3a3c' },
  rowItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, gap: 12 },
  rowTxt: { color: C.text, fontSize: 16, flexShrink: 1 },
  rowVal: { color: C.sub, fontSize: 15 },
  hint: { color: C.sub, fontSize: 13, lineHeight: 19, paddingBottom: 12 },
  sec: { color: C.text, fontSize: 15, paddingTop: 14, paddingBottom: 10 },
  days: { flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 16 },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: '#fff' },
  dayTxt: { color: '#c7c7cc', fontSize: 15 },
  dayTxtOn: { color: '#000', fontWeight: '800' },
  bar: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#3a3a3c', paddingBottom: 6 },
  barBtn: { flex: 1, alignItems: 'center', paddingVertical: 18 },
  barTxt: { color: '#fff', fontSize: 17 },
  barDiv: { width: StyleSheet.hairlineWidth, height: 22, backgroundColor: '#555' },
  code: { color: C.text, fontSize: 30, fontWeight: '700', textAlign: 'center', marginVertical: 14, letterSpacing: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', userSelect: 'none' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 16 },
  chip: { width: '18.6%', paddingVertical: 9, borderRadius: 10, backgroundColor: '#2c2c2e', alignItems: 'center' },
  chipOn: { backgroundColor: '#fff' },
  chipTxt: { color: C.sub, fontSize: 13, fontVariant: ['tabular-nums'] },
  chipTxtOn: { color: '#000', fontWeight: '800' },
  input: { borderWidth: 1, borderColor: '#555', borderRadius: 12, color: '#fff', fontSize: 18, paddingHorizontal: 14, paddingVertical: 12, textAlign: 'center' },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  miniBtn: { color: C.text, fontSize: 24 },
  miniVal: { color: C.text, fontSize: 16, minWidth: 34, textAlign: 'center' },
  toggle: { width: 52, height: 30, borderRadius: 15, backgroundColor: '#3a3a3c', padding: 3, justifyContent: 'center' },
  toggleOn: { backgroundColor: '#fff' },
  knob: { width: 24, height: 24, borderRadius: 12 },
  knobOn: { backgroundColor: '#000', alignSelf: 'flex-end' },
  knobOff: { backgroundColor: '#8e8e93', alignSelf: 'flex-start' },
  save: { backgroundColor: '#fff', borderRadius: 999, paddingVertical: 19, alignItems: 'center', marginTop: 16 },
  saveTxt: { color: '#000', fontSize: 19, fontWeight: '800' },
  fine: { color: C.sub, fontSize: 12, textAlign: 'center', marginTop: 12, lineHeight: 18 },
  glowOuter: { padding: 26, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.05)' },
  glowInner: { backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  armedTime: { color: '#9a9a9f', fontSize: 28, marginTop: 28, fontVariant: ['tabular-nums'] },
  holdBar: { height: 3, backgroundColor: '#fff', marginTop: 20, alignSelf: 'flex-start', borderRadius: 2, maxWidth: 160 },
  armedHint: { color: '#6a6a70', fontSize: 12, marginTop: 10, textAlign: 'center' },
  alarmTime: { color: C.text, fontSize: 64, fontWeight: '200', marginTop: 22, fontVariant: ['tabular-nums'] },
  alarmSub: { color: C.sub, fontSize: 15, marginTop: 6, textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 },
  back: { color: C.text, fontSize: 34, width: 28, lineHeight: 34 },
  headerTitle: { color: C.text, fontSize: 18, fontWeight: '700' },
});
