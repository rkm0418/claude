import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { FONT_FILES, Sym, Text, TextInput } from './src/ui';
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
import { MAX_PRESETS, addPreset, nameChoices, overwritePresets, presetDetail, removePresets, renamePreset, sameData, snapshot, toPatch, toggleId, type Preset } from './src/presets';
import * as Haptics from 'expo-haptics';
import { C } from './src/theme';
import { Float, FadeIn, Halo, PressScale, useFloat, useShake } from './src/motion';

const MOON = require('./assets/moon.png');
// 휠에 넘기는 값은 모듈 상수로 둔다(렌더마다 새 배열이면 휠 모션을 매번 다시 만든다).
const AMPM = [0, 1];
const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const pad = (n: number) => String(n).padStart(2, '0');

export default function App() {
  const [fontsLoaded] = useFonts(FONT_FILES);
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

  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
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
            <Sym style={s.back}>‹</Sym>
          </Pressable>
          <Text style={s.headerTitle}>알람 소리</Text>
          <View style={{ width: 28 }} />
        </View>
        <FadeIn style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={s.pad}>
            <SoundPicker settings={settings} update={update} />
          </ScrollView>
        </FadeIn>
      </SafeAreaView>
    );
  }
  return <MoonHome settings={settings} update={update} onSave={save} onSound={() => setPage('sound')} />;
}

/* ───────── 공통 부품 ───────── */

function Toggle({ on, onPress }: { on: boolean; onPress: () => void }) {
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: on ? 1 : 0, speed: 20, bounciness: 7, useNativeDriver: false }).start();
  }, [on]);
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="switch" accessibilityState={{ checked: on }}>
      <Animated.View style={[s.toggle, { backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: ['#3a3a3c', '#ffffff'], extrapolate: 'clamp' }) }]}>
        <Animated.View
          style={[
            s.knob,
            {
              backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: ['#8e8e93', '#000000'], extrapolate: 'clamp' }),
              transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 22] }) }],
            },
          ]}
        />
      </Animated.View>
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
    <PressScale style={s.rowItem} depth={0.98} onPress={onPress}>{body}</PressScale>
  ) : (
    <View style={s.rowItem}>{body}</View>
  );
}

function soundSummary(st: Settings): string {
  if (st.soundMode === 'random') return `랜덤 ${st.randomIds.length}개`;
  if (st.fixedId === DEFAULT_SOUND_ID) return '기본 알람음';
  return st.sounds.find((x) => x.id === st.fixedId)?.name ?? '기본 알람음';
}

/* ───────── 프리셋 ───────── */

const CARD_GAP = 10;

function PresetCard({ settings, update }: { settings: Settings; update: (p: Partial<Settings>) => void }) {
  const [sel, setSel] = useState<string[]>([]); // 꾹 눌러 고른 프리셋들(여러 개)
  const [naming, setNaming] = useState<{ id: string | null } | null>(null); // 이름 고르기: id가 null이면 새 프리셋, 아니면 이름 바꾸기
  const [nameIdx, setNameIdx] = useState(0);
  const [w, setW] = useState(0);
  const ref = useRef<ScrollViewInstance>(null);
  const cur = snapshot(settings);
  const smart = settings.smartOn;
  const list = settings.presets.filter((x) => x.data.smartOn === smart); // 스마트 알람 / 직접 알람으로 나뉜다
  const selecting = sel.length > 0;
  const full = settings.presets.length >= MAX_PRESETS;
  const cardW = Math.min(w * 0.78, 300);
  const step = cardW + CARD_GAP;
  const target = naming?.id ? (settings.presets.find((x) => x.id === naming.id)?.data ?? cur) : cur;
  const choices = nameChoices(target);
  const choiceIdx = useMemo(() => choices.map((_, i) => i), [choices.length]);
  const canOverwrite = smart || cur.manualSlots.length > 0;

  // 종류를 바꾸면 카드 목록이 바뀌므로 맨 앞으로 돌려 놓고 선택을 비운다.
  useEffect(() => {
    ref.current?.scrollTo({ x: 0, animated: false });
    setSel([]);
    setNaming(null);
  }, [smart]);

  const apply = (pr: Preset) => {
    update(toPatch(pr.data, [DEFAULT_SOUND_ID, ...settings.sounds.map((x) => x.id)]));
    Haptics.selectionAsync().catch(() => {});
  };
  // 스와이프가 멈춘 카드를 바로 적용한다.
  const settle = (x: number) => {
    if (selecting || naming || step <= 0) return;
    const pr = list[Math.round(x / step)];
    if (pr && !sameData(pr.data, cur)) apply(pr);
  };
  const longPress = (id: string) => {
    if (selecting || naming) return;
    setSel([id]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };
  const overwrite = () => {
    if (!canOverwrite) return;
    update({ presets: overwritePresets(settings.presets, sel, cur) });
    setSel([]);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };
  const remove = () => {
    update({ presets: removePresets(settings.presets, sel) });
    setSel([]);
  };
  const openNaming = (id: string | null) => {
    setNameIdx(0);
    setNaming({ id });
  };
  const commit = () => {
    const name = choices[nameIdx];
    if (naming?.id) {
      update({ presets: renamePreset(settings.presets, naming.id, name) });
      setSel([]);
    } else {
      const next = addPreset(settings.presets, name, cur);
      if (next) {
        update({ presets: next });
        setTimeout(() => ref.current?.scrollTo({ x: step * list.length, animated: true }), 60);
      }
    }
    setNaming(null);
  };

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={s.presetHead}>
        <View style={s.ptabs}>
          {[true, false].map((v) => (
            <PressScale key={String(v)} depth={0.92} style={[s.ptab, smart === v && s.ptabOn]} onPress={() => update({ smartOn: v })}>
              <Text style={[s.ptabTxt, smart === v && s.ptabTxtOn]}>{v ? '스마트 알람' : '직접 알람'}</Text>
            </PressScale>
          ))}
        </View>
        {selecting && (
          <Pressable hitSlop={12} onPress={() => setSel([])}>
            <Text style={s.editTxt}>완료</Text>
          </Pressable>
        )}
      </View>
      {w > 0 && (
        <ScrollView
          ref={ref}
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          snapToInterval={step}
          snapToAlignment="start"
          decelerationRate="fast"
          contentContainerStyle={{ paddingRight: Math.max(0, w - cardW) }}
          keyboardShouldPersistTaps="handled"
          onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.x)}
          onScrollEndDrag={(e) => {
            // 손을 뗀 뒤 더 미끄러지지 않는 경우(속도 0)에는 바로 적용한다.
            if (Math.abs(e.nativeEvent.velocity?.x ?? 1) < 0.05) settle(e.nativeEvent.contentOffset.x);
          }}
        >
          {list.map((pr) => {
            const picked = sel.includes(pr.id);
            const on = selecting ? picked : sameData(pr.data, cur);
            return (
              <PressScale
                key={pr.id}
                depth={0.97}
                style={[s.pcard, { width: cardW }, on && s.pcardOn]}
                delayLongPress={380}
                onLongPress={() => longPress(pr.id)}
                onPress={() => (selecting ? setSel((x) => toggleId(x, pr.id)) : apply(pr))}
              >
                <Text style={[s.pcTitle, on && s.pcTitleOn]} numberOfLines={1}>{pr.name}</Text>
                <Text style={[s.pcSub, on && s.pcSubOn]} numberOfLines={1}>{presetDetail(pr.data)}</Text>
                {selecting && (
                  <View style={[s.pcheck, picked && s.pcheckOn]}>{picked && <Sym style={s.pcheckMark}>✓</Sym>}</View>
                )}
              </PressScale>
            );
          })}
          {!full && !selecting && (
            <PressScale depth={0.97} style={[s.pcard, s.pcNew, { width: cardW }]} onPress={() => openNaming(null)}>
              <Text style={s.pcTitle}>＋ 현재 설정 저장</Text>
            </PressScale>
          )}
        </ScrollView>
      )}
      <View style={{ height: 16 }} />
      {selecting && !naming && (
        <FadeIn>
          <View style={s.selBar}>
            <PressScale style={[s.selBtn, !canOverwrite && { opacity: 0.35 }]} disabled={!canOverwrite} depth={0.94} onPress={overwrite}>
              <Text style={s.selTxt}>지금 설정으로 덮어쓰기 {sel.length}</Text>
            </PressScale>
            {sel.length === 1 && (
              <PressScale style={s.selBtn} depth={0.94} onPress={() => openNaming(sel[0])}>
                <Text style={s.selTxt}>이름</Text>
              </PressScale>
            )}
            <PressScale style={s.selBtn} depth={0.94} onPress={remove}>
              <Text style={[s.selTxt, { color: C.bad }]}>삭제 {sel.length}</Text>
            </PressScale>
          </View>
        </FadeIn>
      )}
      {naming && (
        <FadeIn>
          <View style={s.namePick}>
            <Wheel key={naming.id ?? 'new'} values={choiceIdx} value={nameIdx} width={Math.max(150, w - 104)} format={(i) => choices[i]} onChange={setNameIdx} />
            <View style={{ gap: 10 }}>
              <PressScale style={s.nameBtn} depth={0.94} onPress={commit}>
                <Text style={s.nameBtnTxt}>저장</Text>
              </PressScale>
              <PressScale style={s.nameCancel} depth={0.9} onPress={() => setNaming(null)}>
                <Sym style={s.ptxt}>✕</Sym>
              </PressScale>
            </View>
          </View>
        </FadeIn>
      )}
    </View>
  );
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
  const floatY = useFloat(8, 5200);
  const [areaH, setAreaH] = useState(0);
  const [slotY, setSlotY] = useState(0);
  const dy = areaH > 0 ? areaH / 2 - (slotY + D / 2) : 0; // 달을 화면 가운데로 옮기는 거리
  const placed = useRef(false);
  const intro = useRef(new Animated.Value(0)).current; // 처음 켰을 때 달이 떠오르는 모션

  useEffect(() => {
    Animated.timing(intro, { toValue: 1, duration: 1200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);

  useEffect(() => {
    if (areaH === 0) return;
    if (!placed.current) {
      ty.setValue(open ? 0 : dy);
      placed.current = true;
      return;
    }
    Animated.parallel([
      Animated.spring(p, { toValue: open ? 1 : 0, speed: 9, bounciness: 3, useNativeDriver: true }),
      Animated.spring(ty, { toValue: open ? 0 : dy, speed: 9, bounciness: 3, useNativeDriver: true }),
    ]).start();
  }, [open, dy, areaH]);

  const moonOpacity = p.interpolate({ inputRange: [0, 1], outputRange: [1, 0.28], extrapolate: 'clamp' });
  const scale = p.interpolate({ inputRange: [0, 1], outputRange: [1.18, 1] });
  const floatAmp = p.interpolate({ inputRange: [0, 1], outputRange: [1, 0], extrapolate: 'clamp' }); // 설정이 열리면 가만히 있는다
  const closedOnly = p.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' });
  const introY = intro.interpolate({ inputRange: [0, 1], outputRange: [40, 0] });
  const cardIn = (i: number) => ({
    opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [26 + i * 18, 0] }) }],
  });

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
        <Animated.View style={{ opacity: p }}><Text style={s.title}>기상 시간</Text></Animated.View>
        {open && (
          <Pressable style={s.close} onPress={() => setOpen(false)} hitSlop={16}>
            <Sym style={s.closeTxt}>✕</Sym>
          </Pressable>
        )}

        <View style={{ height: D, marginTop: 12 }} onLayout={(e) => setSlotY(e.nativeEvent.layout.y)}>
          <Animated.View style={{ width: D, height: D, alignSelf: 'center', opacity: intro, transform: [{ translateY: ty }, { translateY: introY }, { translateY: Animated.multiply(floatY, floatAmp) }, { scale }] }}>
            <Animated.View pointerEvents="none" style={{ position: 'absolute', opacity: closedOnly }}>
              <Halo size={D} rings={2} period={4200} strength={0.22} />
            </Animated.View>
            <Pressable onPress={() => !open && setOpen(true)} style={[s.circle, { width: D, height: D, borderRadius: D / 2 }]} accessibilityLabel="달, 눌러서 알람 설정">
              <Animated.Image source={MOON} style={[StyleSheet.absoluteFill, { opacity: moonOpacity }]} resizeMode="cover" />
              <Animated.View pointerEvents="none" style={[s.ring, { borderRadius: D / 2, opacity: p }]} />
              <Animated.View style={[s.wheels, { opacity: p }]} pointerEvents={open ? 'auto' : 'none'}>
                {settings.smartOn ? (
                  <>
                    <Wheel values={AMPM} value={pm} width={70} format={(v) => (v ? '오후' : '오전')} onChange={(v) => update({ smartHour: to24(v as 0 | 1, h12) })} />
                    <Wheel loop values={HOURS} value={h12} width={64} format={(v) => String(v)} onChange={(v) => update({ smartHour: to24(pm as 0 | 1, v) })} />
                    <Text style={s.unit}>시</Text>
                  </>
                ) : (
                  <View style={{ alignItems: 'center' }}>
                    <Text style={s.countBig}>{settings.manualSlots.length}</Text>
                    <Text style={s.countSub}>개 선택</Text>
                  </View>
                )}
              </Animated.View>
            </Pressable>
          </Animated.View>
        </View>

        <View style={{ flex: 1, marginTop: 10 }} pointerEvents={open ? 'auto' : 'none'}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
            <Animated.View style={[s.card, cardIn(0)]}>
              <PresetCard settings={settings} update={update} />
            </Animated.View>

            <Animated.View style={[s.card, cardIn(1)]}>
              <Row label="스마트 알람" right={<Toggle on={settings.smartOn} onPress={() => update({ smartOn: !settings.smartOn })} />} />
              {!settings.smartOn && (
                <FadeIn>
                  {settings.manualSlots.length > 0 && (
                    <View style={s.clearRow}>
                      <PressScale depth={0.94} style={s.clearBtn} onPress={() => update({ manualSlots: [] })}>
                        <Text style={s.clearTxt}>모두 해제 {settings.manualSlots.length}</Text>
                      </PressScale>
                    </View>
                  )}
                  <View style={s.grid}>
                    {slots.map((m) => {
                      const on = settings.manualSlots.includes(m);
                      return (
                        <PressScale key={m} onPress={() => toggleSlot(m)} depth={0.9} style={[s.chip, on && s.chipOn]}>
                          <Text style={[s.chipTxt, on && s.chipTxtOn]}>{slotLabel(m)}</Text>
                        </PressScale>
                      );
                    })}
                  </View>
                </FadeIn>
              )}
            </Animated.View>

            <Animated.View style={[s.card, cardIn(2)]}>
              <Text style={s.sec}>{daysSummary(settings.days)}</Text>
              <View style={s.days}>
                {DAY_LABELS.map((lb, i) => {
                  const on = settings.days.includes(DAY_VALUES[i]);
                  return (
                    <View key={lb} style={s.dayCell}>
                      <PressScale onPress={() => toggleDay(DAY_VALUES[i])} depth={0.82} style={[s.day, on && s.dayOn]}>
                        <Text style={[s.dayTxt, on && s.dayTxtOn]}>{lb}</Text>
                      </PressScale>
                    </View>
                  );
                })}
              </View>
            </Animated.View>

            <Animated.View style={[s.card, cardIn(3)]}>
              <Row label="알람 소리" onPress={onSound} right={<Text style={s.rowVal}>{soundSummary(settings)}  <Sym>›</Sym></Text>} />
              <View style={s.sep} />
              <Row label="수면 방지" right={<Toggle on={settings.guardOn} onPress={() => update({ guardOn: !settings.guardOn })} />} />
              <View style={s.sep} />
              <Row label={`${RERING_INTERVAL_MIN}분 간격으로 다시 울리기`} right={<Toggle on={settings.reRingOn} onPress={() => update({ reRingOn: !settings.reRingOn })} />} />
              {settings.reRingOn && (
                <FadeIn>
                  <View style={[s.rowItem, { paddingTop: 0, justifyContent: 'flex-end' }]}>
                    <View style={s.mini}>
                      <PressScale depth={0.8} hitSlop={8} onPress={() => update({ reRingCount: Math.max(1, settings.reRingCount - 1) })}><Sym style={s.miniBtn}>−</Sym></PressScale>
                      <Text style={s.miniVal}>{settings.reRingCount}회</Text>
                      <PressScale depth={0.8} hitSlop={8} onPress={() => update({ reRingCount: Math.min(5, settings.reRingCount + 1) })}><Text style={s.miniBtn}>＋</Text></PressScale>
                    </View>
                  </View>
                </FadeIn>
              )}
            </Animated.View>
          </ScrollView>
          <Animated.View style={[s.bar, { opacity: p, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [70, 0] }) }] }]}>
            <PressScale style={s.barBtn} depth={0.96} onPress={() => setOpen(false)}>
              <Text style={s.barTxt}>취소</Text>
            </PressScale>
            <View style={s.barDiv} />
            <PressScale style={s.barBtn} depth={0.96} disabled={!canSave} onPress={onSave}>
              <Text style={[s.barTxt, { fontWeight: '800' }, !canSave && { opacity: 0.35 }]}>저장</Text>
            </PressScale>
          </Animated.View>
        </View>
      </View>
    </SafeAreaView>
  );
}

/* ───────── 달을 길게 눌러 취소 ───────── */

function HoldMoon({ size, onDone, children }: { size: number; onDone: () => void; children?: React.ReactNode }) {
  const progress = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(1)).current;
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const start = () => {
    progress.setValue(0);
    Animated.spring(press, { toValue: 0.9, speed: 12, useNativeDriver: true }).start();
    anim.current = Animated.timing(progress, { toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: false });
    anim.current.start(({ finished }) => finished && onDone());
  };
  const end = () => {
    anim.current?.stop();
    progress.setValue(0);
    Animated.spring(press, { toValue: 1, speed: 12, bounciness: 8, useNativeDriver: true }).start();
  };
  const box = size + 20 + 52;
  return (
    <FadeIn style={{ alignItems: 'center' }}>
      <Float amp={7} period={5200}>
      <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
        <Halo size={size + 20} rings={2} period={4200} />
        <Pressable onPressIn={start} onPressOut={end} accessibilityLabel="달을 길게 누르면 취소">
          <Animated.View style={{ transform: [{ scale: press }] }}>
            <View style={s.glowOuter}>
              <View style={[s.glowInner, { width: size + 20, height: size + 20, borderRadius: (size + 20) / 2 }]}>
                <Image source={MOON} style={{ width: size, height: size }} />
              </View>
            </View>
          </Animated.View>
        </Pressable>
      </View>
      </Float>
      {children}
      <Animated.View style={[s.holdBar, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
    </FadeIn>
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
        <Text style={s.armedHint}>{left}회 남음</Text>
      </HoldMoon>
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
  const shake = useShake();
  const btn = useRef(new Animated.Value(ok ? 1 : 0)).current;
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (wrong) {
      shake.trigger();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
  }, [wrong]);
  useEffect(() => {
    Animated.spring(btn, { toValue: ok ? 1 : 0, speed: 14, bounciness: 10, useNativeDriver: true }).start();
    if (ok && guard) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [ok]);
  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={[s.root, s.center]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FadeIn style={{ alignItems: 'center', width: '100%' }}>
          <Float amp={11} period={2600}>
            <View style={{ width: 280, height: 280, alignItems: 'center', justifyContent: 'center' }}>
              <Halo size={210} rings={3} period={2200} strength={0.4} />
              <View style={s.glowOuter}>
                <View style={[s.glowInner, { width: 190, height: 190, borderRadius: 95 }]}>
                  <Image source={MOON} style={{ width: 170, height: 170 }} />
                </View>
              </View>
            </View>
          </Float>
          <Text style={s.alarmTime}>{clock(now)}</Text>
          {again && <Text style={s.alarmSub}>다시 울림</Text>}
          {guard && (
            <Animated.View style={[{ width: '100%', maxWidth: 360, marginTop: 18 }, shake.style]}>
              <Text style={s.code} selectable={false}>{code}</Text>
              <TextInput
                style={[s.input, wrong && { borderColor: C.bad }, ok && { borderColor: C.good }]}
                value={text}
                onChangeText={setText}
                placeholder="입력"
                placeholderTextColor="#666"
                autoCorrect={false}
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                contextMenuHidden
                maxLength={code.length + 2}
                returnKeyType="done"
              />
            </Animated.View>
          )}
          <Animated.View style={{ opacity: btn.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1], extrapolate: 'clamp' }), transform: [{ scale: btn.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }}>
            <PressScale style={[s.save, { marginTop: 26, width: 260 }]} disabled={!ok} onPress={onStop}>
              <Text style={s.saveTxt}>알람 끄기</Text>
            </PressScale>
          </Animated.View>
        </FadeIn>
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
  rowTxt: { color: C.text, fontSize: 15, flexShrink: 1 },
  rowVal: { color: C.sub, fontSize: 15 },
  hint: { color: C.sub, fontSize: 13, lineHeight: 19, paddingBottom: 12 },
  sec: { color: C.text, fontSize: 15, paddingTop: 14, paddingBottom: 10 },
  presetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  ptabs: { flexDirection: 'row', gap: 6 },
  ptab: { paddingHorizontal: 14, height: 34, borderRadius: 17, justifyContent: 'center' },
  ptabOn: { backgroundColor: '#fff' },
  ptabTxt: { color: C.sub, fontSize: 14 },
  ptabTxtOn: { color: '#000', fontWeight: '700' },
  pcard: { height: 78, borderRadius: 18, backgroundColor: '#2c2c2e', paddingHorizontal: 16, justifyContent: 'center', marginRight: CARD_GAP },
  pcardOn: { backgroundColor: '#fff' },
  pcTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  pcTitleOn: { color: '#000' },
  pcSub: { color: C.sub, fontSize: 13, marginTop: 6 },
  pcSubOn: { color: '#48484a' },
  pcNew: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#555', borderStyle: 'dashed', alignItems: 'center' },
  pcheck: { position: 'absolute', right: 14, top: 12, width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#8e8e93', alignItems: 'center', justifyContent: 'center' },
  pcheckOn: { backgroundColor: '#000', borderColor: '#000' },
  pcheckMark: { color: '#fff', fontSize: 13, fontWeight: '800' },
  selBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 16 },
  selBtn: { paddingHorizontal: 14, height: 40, borderRadius: 20, backgroundColor: '#2c2c2e', justifyContent: 'center' },
  selTxt: { color: '#fff', fontSize: 14 },
  namePick: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12 },
  editTxt: { color: C.sub, fontSize: 14 },
  presetRow: { gap: 8, paddingBottom: 16, paddingRight: 8 },
  pchip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 38, borderRadius: 19, backgroundColor: '#2c2c2e' },
  pchipOn: { backgroundColor: '#fff' },
  ptxt: { color: '#fff', fontSize: 14 },
  ptxtOn: { color: '#000', fontWeight: '700' },
  pnew: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#555', borderStyle: 'dashed' },
  pdel: { color: C.bad, fontSize: 13 },
  nameRow: { flexDirection: 'row', gap: 8, paddingBottom: 16 },
  nameInput: { flex: 1, borderWidth: 1, borderColor: '#555', borderRadius: 12, color: '#fff', fontSize: 15, paddingHorizontal: 12, paddingVertical: 10 },
  nameBtn: { backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 18, justifyContent: 'center' },
  nameBtnTxt: { color: '#000', fontSize: 15, fontWeight: '700' },
  nameCancel: { width: 40, borderRadius: 12, backgroundColor: '#2c2c2e', alignItems: 'center', justifyContent: 'center' },
  days: { flexDirection: 'row', paddingBottom: 16 },
  dayCell: { flex: 1, alignItems: 'center' },
  day: { width: '100%', maxWidth: 38, aspectRatio: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: '#fff' },
  dayTxt: { color: '#c7c7cc', fontSize: 15 },
  dayTxtOn: { color: '#000', fontWeight: '800' },
  bar: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#3a3a3c', paddingBottom: 6 },
  barBtn: { flex: 1, alignItems: 'center', paddingVertical: 18 },
  barTxt: { color: '#fff', fontSize: 17 },
  barDiv: { width: StyleSheet.hairlineWidth, height: 22, backgroundColor: '#555' },
  code: { color: C.text, fontSize: 30, fontWeight: '700', textAlign: 'center', marginVertical: 14, letterSpacing: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', userSelect: 'none' },
  clearRow: { alignItems: 'flex-end', paddingBottom: 10 },
  clearBtn: { paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: '#2c2c2e', justifyContent: 'center' },
  clearTxt: { color: C.bad, fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 16 },
  chip: { width: '18.6%', paddingVertical: 9, borderRadius: 10, backgroundColor: '#2c2c2e', alignItems: 'center' },
  chipOn: { backgroundColor: '#fff' },
  chipTxt: { color: C.sub, fontSize: 13, fontVariant: ['tabular-nums'] },
  chipTxtOn: { color: '#000', fontWeight: '800' },
  input: { borderWidth: 1, borderColor: '#555', borderRadius: 12, color: '#fff', fontSize: 18, paddingHorizontal: 14, paddingVertical: 12, textAlign: 'center' },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  miniBtn: { color: C.text, fontSize: 24 },
  miniVal: { color: C.text, fontSize: 16, minWidth: 34, textAlign: 'center' },
  toggle: { width: 52, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' },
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
  holdBar: { height: 3, backgroundColor: '#fff', marginTop: 20, alignSelf: 'center', borderRadius: 2, width: 0, maxWidth: 160 },
  armedHint: { color: '#6a6a70', fontSize: 12, marginTop: 10, textAlign: 'center' },
  alarmTime: { color: C.text, fontSize: 64, fontWeight: '200', marginTop: 22, fontVariant: ['tabular-nums'] },
  alarmSub: { color: C.sub, fontSize: 15, marginTop: 6, textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 },
  back: { color: C.text, fontSize: 34, width: 28, lineHeight: 34 },
  headerTitle: { color: C.text, fontSize: 18, fontWeight: '700' },
});
