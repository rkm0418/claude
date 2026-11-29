import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { useNightTracker, TrackerResult } from './src/useNightTracker';
import {
  DEFAULT_SETTINGS,
  NightRecord,
  Settings,
  SavedSession,
  addRecord,
  clearSession,
  loadHistory,
  loadSession,
  loadSettings,
  nextWakeMs,
  saveSettings,
} from './src/storage';
import {
  SleepSummary,
  adviceFor,
  analyzeNight,
  clock,
  formatDuration,
} from './src/analysis';
import { Hypnogram } from './src/Hypnogram';
import { C } from './src/theme';

type Screen = 'home' | 'result' | 'history';

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<NightRecord[]>([]);
  const [current, setCurrent] = useState<NightRecord | null>(null);
  const [pending, setPending] = useState<SavedSession | null>(null);
  const [targetMs, setTargetMs] = useState<number | null>(null);
  const [startAt, setStartAt] = useState<number | null>(null); // 배터리 절약 모드: 이 시각에 측정 시작
  const [partialRun, setPartialRun] = useState(false);

  useEffect(() => {
    loadSettings().then(setSettings);
    loadHistory().then(setHistory);
    loadSession().then((s) => setPending(s && s.db.length >= 1800 ? s : null));
  }, []);

  const finishNight = useCallback(
    async (r: TrackerResult | { startMs: number; endMs: number; db: number[]; motion: number[]; wokeAt: 'manual' }) => {
      const summary = analyzeNight(r.db, r.motion);
      await clearSession().catch(() => {});
      setPending(null);
      if (!summary) {
        Alert.alert('기록이 너무 짧아요', '분석하려면 최소 30분 이상 측정해야 해요.');
        setScreen('home');
        return;
      }
      const rec: NightRecord = {
        id: String(r.startMs),
        startMs: r.startMs,
        endMs: r.endMs,
        summary,
        wokeAt: r.wokeAt,
        partial: partialRun,
      };
      await addRecord(rec);
      setHistory(await loadHistory());
      setCurrent(rec);
      setScreen('result');
    },
    [partialRun],
  );

  const tracker = useNightTracker({
    targetMs,
    windowMin: settings.windowMin,
    minElapsedSec: partialRun ? 5 * 60 : 30 * 60,
    onFinish: finishNight,
  });

  const updateSettings = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next).catch(() => {});
  };

  const begin = async () => {
    const target = settings.alarmOn ? nextWakeMs(Date.now(), settings) : null;
    setTargetMs(target);
    // 배터리 절약 모드: 알람 직전 leadMin분 전까지는 마이크·센서를 켜지 않고 기다린다.
    const saver = settings.alarmOn && settings.alarmOnlyMode && target !== null;
    setPartialRun(saver);
    const at = saver ? target! - settings.leadMin * 60_000 : null;
    if (at !== null && at > Date.now() + 5_000) setStartAt(at);
    else await tracker.start();
  };

  // 대기 중이면 시작 시각이 될 때 측정을 시작한다.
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

  if (startAt !== null) {
    return (
      <Waiting
        startAt={startAt}
        targetMs={targetMs}
        cancel={() => {
          setStartAt(null);
          setPartialRun(false);
        }}
      />
    );
  }

  if (tracker.state !== 'idle') {
    return (
      <Tracking
        tracker={tracker}
        targetMs={targetMs}
        windowMin={settings.windowMin}
      />
    );
  }

  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="light" />
      <View style={s.tabs}>
        <Tab label="오늘 밤" on={screen === 'home'} onPress={() => setScreen('home')} />
        <Tab label="결과" on={screen === 'result'} onPress={() => current && setScreen('result')} />
        <Tab label="기록" on={screen === 'history'} onPress={() => setScreen('history')} />
      </View>
      <ScrollView contentContainerStyle={s.scroll}>
        {screen === 'home' && (
          <Home
            settings={settings}
            update={updateSettings}
            begin={begin}
            error={tracker.error}
            pending={pending}
            analyzePending={() =>
              pending &&
              finishNight({
                startMs: pending.startMs,
                endMs: pending.startMs + pending.db.length * 1000,
                db: pending.db,
                motion: pending.motion,
                wokeAt: 'manual',
              })
            }
            discardPending={() => {
              clearSession();
              setPending(null);
            }}
          />
        )}
        {screen === 'result' && current && <Result rec={current} />}
        {screen === 'history' && (
          <History
            list={history}
            open={(r) => {
              setCurrent(r);
              setScreen('result');
            }}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Tab({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.tab, on && s.tabOn]}>
      <Text style={[s.tabText, on && { color: C.text }]}>{label}</Text>
    </Pressable>
  );
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function Stepper({ label, value, onChange, min, max, step = 1, unit = '' }: {
  label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string;
}) {
  return (
    <View style={s.stepper}>
      <Text style={s.sub}>{label}</Text>
      <View style={s.stepRow}>
        <Pressable style={s.stepBtn} onPress={() => onChange(value - step < min ? max : value - step)}>
          <Text style={s.stepTxt}>−</Text>
        </Pressable>
        <Text style={s.stepVal}>{pad(value)}{unit}</Text>
        <Pressable style={s.stepBtn} onPress={() => onChange(value + step > max ? min : value + step)}>
          <Text style={s.stepTxt}>＋</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Home(props: {
  settings: Settings;
  update: (p: Partial<Settings>) => void;
  begin: () => void;
  error: string | null;
  pending: SavedSession | null;
  analyzePending: () => void;
  discardPending: () => void;
}) {
  const { settings: st, update } = props;
  return (
    <View>
      <Text style={s.h1}>얕은 잠에 깨워 드려요</Text>
      <Text style={s.sub}>
        잠든 동안 소리와 침대 움직임을 분석하고, 설정한 시각 직전 얕은 잠일 때 알람을 울려요.
      </Text>

      {props.pending && (
        <View style={[s.card, { borderColor: C.warn, borderWidth: 1 }]}>
          <Text style={s.cardTitle}>중단된 기록이 있어요</Text>
          <Text style={s.sub}>{formatDuration(props.pending.db.length)} 분량이 저장돼 있어요.</Text>
          <View style={s.row}>
            <Pressable style={[s.btnSm, { backgroundColor: C.accent }]} onPress={props.analyzePending}>
              <Text style={s.btnSmTxt}>분석하기</Text>
            </Pressable>
            <Pressable style={[s.btnSm, { backgroundColor: C.card2 }]} onPress={props.discardPending}>
              <Text style={s.btnSmTxt}>버리기</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={s.card}>
        <View style={s.rowBetween}>
          <Text style={s.cardTitle}>스마트 알람</Text>
          <Pressable
            onPress={() => update({ alarmOn: !st.alarmOn })}
            style={[s.toggle, st.alarmOn && { backgroundColor: C.accent }]}
          >
            <View style={[s.knob, st.alarmOn && { alignSelf: 'flex-end' }]} />
          </Pressable>
        </View>
        {st.alarmOn && (
          <>
            <View style={s.row}>
              <Stepper label="시" value={st.wakeHour} min={0} max={23} onChange={(v) => update({ wakeHour: v })} />
              <Text style={s.colon}>:</Text>
              <Stepper label="분" value={st.wakeMinute} min={0} max={55} step={5} onChange={(v) => update({ wakeMinute: v })} />
            </View>
            <View style={s.row}>
              <Stepper label="알람 시간대(분 전부터)" value={st.windowMin} min={10} max={60} step={5} onChange={(v) => update({ windowMin: v })} />
            </View>
            <View style={[s.rowBetween, { marginTop: 16 }]}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={s.cardTitle}>배터리 절약 모드</Text>
                <Text style={s.sub}>
                  알람 {st.leadMin}분 전부터만 측정해요. 마이크·센서를 밤새 켜지 않지만 수면 점수는 나오지 않아요.
                </Text>
              </View>
              <Pressable
                onPress={() => update({ alarmOnlyMode: !st.alarmOnlyMode })}
                style={[s.toggle, st.alarmOnlyMode && { backgroundColor: C.accent }]}
              >
                <View style={[s.knob, st.alarmOnlyMode && { alignSelf: 'flex-end' }]} />
              </Pressable>
            </View>
            {st.alarmOnlyMode && (
              <View style={s.row}>
                <Stepper label="측정 시작(알람 몇 분 전)" value={st.leadMin} min={40} max={120} step={10} onChange={(v) => update({ leadMin: v })} />
              </View>
            )}
            <Text style={[s.sub, { marginTop: 12 }]}>
              {pad(st.wakeHour)}:{pad(st.wakeMinute)} 기준 {st.windowMin}분 전부터 얕은 잠이 감지되면 먼저 깨워요. 감지되지 않으면 정각에 울려요.
            </Text>
          </>
        )}
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>자기 전에 확인하세요</Text>
        <Text style={s.tip}>• 폰을 베개 옆 매트리스 위에 두면 뒤척임을 더 정확히 잡아요.</Text>
        <Text style={s.tip}>• 충전기를 꽂고, 화면은 켜 둔 채로 앱을 열어 두세요.</Text>
        <Text style={s.tip}>• 무음/방해금지 모드여도 알람은 울리지만, 볼륨은 미리 올려 두세요.</Text>
        <Text style={s.tip}>• 소리는 기기 안에서 분석만 하고 녹음 내용은 저장·전송하지 않아요.</Text>
      </View>

      {props.error && <Text style={s.error}>{props.error}</Text>}
      <Pressable style={s.btn} onPress={props.begin}>
        <Text style={s.btnTxt}>수면 측정 시작</Text>
      </Pressable>
    </View>
  );
}

function Waiting({ startAt, targetMs, cancel }: { startAt: number; targetMs: number | null; cancel: () => void }) {
  useKeepAwake();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <SafeAreaView style={[s.root, { backgroundColor: '#05070f', justifyContent: 'center', padding: 24 }]}>
      <StatusBar style="light" />
      <Text style={[s.bigClock, { opacity: 0.55 }]}>{clock(now)}</Text>
      <Text style={[s.sub, { textAlign: 'center' }]}>배터리 절약 대기 중 · 마이크와 센서는 꺼져 있어요</Text>
      <Text style={[s.sub, { textAlign: 'center', marginTop: 6 }]}>
        {clock(startAt)}에 측정을 시작하고{targetMs ? ` ${clock(targetMs)} 전 얕은 잠에 깨워요` : ''}
      </Text>
      <Text style={[s.sub, { textAlign: 'center', marginTop: 6 }]}>앱을 닫지 말고 충전기를 꽂아 두세요.</Text>
      <Pressable style={[s.btn, { backgroundColor: C.card2, marginTop: 48 }]} onLongPress={cancel} delayLongPress={1500}>
        <Text style={s.btnTxt}>길게 눌러 취소</Text>
      </Pressable>
    </SafeAreaView>
  );
}

function Tracking({ tracker, targetMs, windowMin }: {
  tracker: ReturnType<typeof useNightTracker>;
  targetMs: number | null;
  windowMin: number;
}) {
  useKeepAwake();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const alarm = tracker.state === 'alarm';
  const level = Math.max(0, Math.min(1, (tracker.live.db + 70) / 60));

  return (
    <SafeAreaView style={[s.root, { backgroundColor: alarm ? '#1b2a52' : '#05070f', justifyContent: 'center', padding: 24 }]}>
      <StatusBar style="light" />
      {alarm ? (
        <>
          <Text style={s.bigClock}>{clock(now)}</Text>
          <Text style={[s.h1, { textAlign: 'center' }]}>좋은 아침이에요 ☀️</Text>
          <Text style={[s.sub, { textAlign: 'center', marginBottom: 32 }]}>
            얕은 잠일 때 깨웠어요. 천천히 일어나 보세요.
          </Text>
          <Pressable style={s.btn} onPress={() => tracker.finish()}>
            <Text style={s.btnTxt}>알람 끄고 결과 보기</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={[s.bigClock, { opacity: 0.55 }]}>{clock(now)}</Text>
          <Text style={[s.sub, { textAlign: 'center' }]}>
            측정 중 · {formatDuration(tracker.live.elapsedSec)}
          </Text>
          {targetMs && (
            <Text style={[s.sub, { textAlign: 'center', marginTop: 4 }]}>
              알람 {clock(targetMs - windowMin * 60_000)} ~ {clock(targetMs)} 사이 얕은 잠에
            </Text>
          )}
          <View style={s.meter}>
            <View style={[s.meterFill, { width: `${level * 100}%` }]} />
          </View>
          <Text style={[s.sub, { textAlign: 'center' }]}>
            {tracker.live.usingMotion ? '소리 + 움직임 센서 사용 중' : '소리만 사용 중 (움직임 센서 없음)'}
          </Text>
          <Pressable
            style={[s.btn, { backgroundColor: C.card2, marginTop: 48 }]}
            onLongPress={() => tracker.finish('manual')}
            delayLongPress={1500}
          >
            <Text style={s.btnTxt}>길게 눌러 종료</Text>
          </Pressable>
        </>
      )}
    </SafeAreaView>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={s.stat}>
      <Text style={[s.statVal, color ? { color } : null]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

function Result({ rec }: { rec: NightRecord }) {
  const sum: SleepSummary = rec.summary;
  const tips = useMemo(() => adviceFor(sum), [sum]);
  const scoreColor = sum.score >= 80 ? C.good : sum.score >= 60 ? C.warn : C.bad;
  const wokeText = { smart: '얕은 잠에 깨움', target: '정각에 깨움', manual: '직접 종료' }[rec.wokeAt];
  const pct = (v: number) => `${Math.round((v / Math.max(1, sum.asleepSec)) * 100)}%`;
  return (
    <View>
      <Text style={s.sub}>
        {new Date(rec.startMs).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })} · {clock(rec.startMs)} → {clock(rec.endMs)} · {wokeText}
      </Text>
      <View style={s.scoreWrap}>
        {rec.partial ? (
          <>
            <Text style={[s.h1, { marginTop: 0 }]}>마지막 {formatDuration(sum.totalSec)} 분석</Text>
            <Text style={s.sub}>배터리 절약 모드라 수면 점수는 제공되지 않아요.</Text>
          </>
        ) : (
          <>
            <Text style={[s.score, { color: scoreColor }]}>{sum.score}</Text>
            <Text style={s.sub}>수면 점수</Text>
          </>
        )}
      </View>
      <View style={s.card}>
        <Hypnogram epochs={sum.epochs} startMs={rec.startMs} />
      </View>
      <View style={s.grid}>
        <Stat label="수면 시간" value={formatDuration(sum.asleepSec)} />
        <Stat label="수면 효율" value={`${Math.round(sum.efficiency * 100)}%`} />
        <Stat label="잠드는 데" value={formatDuration(sum.latencySec)} />
        <Stat label="깊은 잠" value={pct(sum.deepSec)} color={C.deep} />
        <Stat label="얕은 잠" value={pct(sum.lightSec)} color={C.light} />
        <Stat label="렘(추정)" value={pct(sum.remSec)} color={C.rem} />
        <Stat label="코골이" value={sum.snoreEvents ? `${sum.snoreEvents}회 · ${formatDuration(sum.snoreSec)}` : '없음'} color={C.warn} />
        <Stat label="뒤척임" value={`${sum.movementCount}회`} />
        <Stat label="소음" value={`${sum.noiseCount}회`} />
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>오늘의 조언</Text>
        {tips.map((t, i) => (
          <Text key={i} style={s.tip}>• {t}</Text>
        ))}
      </View>
      <Text style={s.fine}>
        {sum.usedMotion ? '소리와 침대 움직임을 함께 분석했어요. ' : '소리만으로 분석했어요. 폰을 매트리스 위에 두면 더 정확해져요. '}
        수면 단계는 추정치이며 의료 진단이 아니에요.
      </Text>
    </View>
  );
}

function History({ list, open }: { list: NightRecord[]; open: (r: NightRecord) => void }) {
  if (list.length === 0) {
    return <Text style={s.sub}>아직 기록이 없어요. 오늘 밤 처음 측정해 보세요.</Text>;
  }
  const full = list.filter((r) => !r.partial);
  const recent = full.slice(0, 7);
  const avg = recent.length ? Math.round(recent.reduce((a, r) => a + r.summary.score, 0) / recent.length) : 0;
  return (
    <View>
      <View style={s.card}>
        <Text style={s.sub}>{recent.length ? `최근 ${recent.length}번 평균 점수` : '전체 밤 측정 기록이 없어 평균 점수가 없어요'}</Text>
        <Text style={[s.score, { fontSize: 44 }]}>{avg}</Text>
        <View style={s.spark}>
          {[...full.slice(0, 14)].reverse().map((r) => (
            <View key={r.id} style={[s.sparkBar, { height: 6 + r.summary.score * 0.5, backgroundColor: r.summary.score >= 80 ? C.good : r.summary.score >= 60 ? C.warn : C.bad }]} />
          ))}
        </View>
      </View>
      {list.map((r) => (
        <Pressable key={r.id} style={s.item} onPress={() => open(r)}>
          <View>
            <Text style={s.cardTitle}>
              {new Date(r.startMs).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric', weekday: 'short' })}
            </Text>
            <Text style={s.sub}>{formatDuration(r.summary.asleepSec)} · 효율 {Math.round(r.summary.efficiency * 100)}%</Text>
          </View>
          <Text style={[s.itemScore, { color: r.partial ? C.sub : r.summary.score >= 80 ? C.good : r.summary.score >= 60 ? C.warn : C.bad }]}>{r.partial ? '—' : r.summary.score}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 60 },
  tabs: { flexDirection: 'row', margin: 16, marginBottom: 0, backgroundColor: C.card, borderRadius: 14, padding: 4 },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  tabOn: { backgroundColor: C.card2 },
  tabText: { color: C.sub, fontWeight: '600' },
  h1: { color: C.text, fontSize: 26, fontWeight: '800', marginBottom: 8, marginTop: 12 },
  sub: { color: C.sub, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 18, marginTop: 16 },
  cardTitle: { color: C.text, fontSize: 16, fontWeight: '700', marginBottom: 6 },
  tip: { color: C.sub, fontSize: 14, lineHeight: 22, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepper: { flex: 1 },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, backgroundColor: C.card2, borderRadius: 12, padding: 6 },
  stepBtn: { width: 40, height: 40, borderRadius: 10, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  stepTxt: { color: C.text, fontSize: 20 },
  stepVal: { color: C.text, fontSize: 24, fontWeight: '700' },
  colon: { color: C.text, fontSize: 28, marginTop: 18 },
  toggle: { width: 52, height: 30, borderRadius: 15, backgroundColor: C.card2, padding: 3, justifyContent: 'center' },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', alignSelf: 'flex-start' },
  btn: { backgroundColor: C.accent, borderRadius: 16, paddingVertical: 18, alignItems: 'center', marginTop: 20 },
  btnTxt: { color: '#fff', fontSize: 18, fontWeight: '800' },
  btnSm: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  btnSmTxt: { color: '#fff', fontWeight: '700' },
  error: { color: C.bad, marginTop: 12 },
  bigClock: { color: C.text, fontSize: 72, fontWeight: '200', textAlign: 'center', marginBottom: 8 },
  meter: { height: 6, borderRadius: 3, backgroundColor: C.card2, marginVertical: 24, overflow: 'hidden' },
  meterFill: { height: 6, backgroundColor: C.accent },
  scoreWrap: { alignItems: 'center', marginTop: 12 },
  score: { fontSize: 72, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  stat: { width: '31%', flexGrow: 1, backgroundColor: C.card, borderRadius: 14, padding: 12 },
  statVal: { color: C.text, fontSize: 17, fontWeight: '700' },
  statLabel: { color: C.sub, fontSize: 12, marginTop: 4 },
  fine: { color: C.sub, fontSize: 12, marginTop: 20, lineHeight: 18 },
  item: { backgroundColor: C.card, borderRadius: 14, padding: 16, marginTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemScore: { fontSize: 28, fontWeight: '800' },
  spark: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 60, marginTop: 8 },
  sparkBar: { flex: 1, borderRadius: 3 },
});
