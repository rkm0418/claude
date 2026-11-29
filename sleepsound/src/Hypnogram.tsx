import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { C } from './theme';
import { Epoch, Stage, clock } from './analysis';

const ROW: Stage[] = ['awake', 'rem', 'light', 'deep'];
const COLOR: Record<Stage, string> = { awake: C.awake, rem: C.rem, light: C.light, deep: C.deep };
const NAME: Record<Stage, string> = { awake: '깸', rem: '렘', light: '얕은 잠', deep: '깊은 잠' };

/** 수면 단계 그래프(힙노그램). 위로 갈수록 깨어 있는 상태. */
export function Hypnogram({ epochs, startMs }: { epochs: Epoch[]; startMs: number }) {
  if (epochs.length === 0) return null;
  const endMs = startMs + epochs.length * 300_000;
  return (
    <View>
      <View style={s.chart}>
        <View style={s.labels}>
          {ROW.map((r) => (
            <Text key={r} style={s.label}>
              {NAME[r]}
            </Text>
          ))}
        </View>
        <View style={s.cols}>
          {epochs.map((e, i) => (
            <View key={i} style={s.col}>
              {ROW.map((r) => (
                <View key={r} style={s.cell}>
                  {e.stage === r && <View style={[s.bar, { backgroundColor: COLOR[r] }]} />}
                </View>
              ))}
              {e.snoring && <View style={s.snoreDot} />}
            </View>
          ))}
        </View>
      </View>
      <View style={s.axis}>
        <Text style={s.label}>{clock(startMs)}</Text>
        <Text style={s.label}>{clock(startMs + (endMs - startMs) / 2)}</Text>
        <Text style={s.label}>{clock(endMs)}</Text>
      </View>
      <Text style={s.legend}>● 주황 점은 코골이가 있던 구간</Text>
    </View>
  );
}

const s = StyleSheet.create({
  chart: { flexDirection: 'row', height: 140 },
  labels: { width: 52, justifyContent: 'space-around' },
  label: { color: C.sub, fontSize: 11 },
  cols: { flex: 1, flexDirection: 'row' },
  col: { flex: 1, justifyContent: 'space-around', position: 'relative' },
  cell: { flex: 1, justifyContent: 'center' },
  bar: { height: 14, borderRadius: 2, marginHorizontal: 0.5 },
  snoreDot: { position: 'absolute', bottom: -6, alignSelf: 'center', width: 4, height: 4, borderRadius: 2, backgroundColor: C.warn },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: 52, marginTop: 10 },
  legend: { color: C.sub, fontSize: 11, marginTop: 6 },
});
