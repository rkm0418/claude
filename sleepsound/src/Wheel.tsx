import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { C } from './theme';

export const ITEM = 44;
const REPEAT = 31; // loop 휠은 값을 이만큼 이어 붙이고 가운데에서 시작한다

/** 위아래로 돌려 고르는 휠. 가운데 칸이 선택값. loop면 끝(12)에서 처음(1)으로 끝없이 돈다. */
export function Wheel({ values, value, onChange, format, width = 76, loop = false }: {
  values: number[]; value: number; onChange: (v: number) => void; format?: (v: number) => string; width?: number; loop?: boolean;
}) {
  const ref = useRef<ScrollViewInstance>(null);
  const [live, setLive] = useState(value);
  const fmt = format ?? ((v: number) => String(v).padStart(2, '0'));
  const N = values.length;
  const mid = Math.floor(REPEAT / 2);
  const list = useMemo(() => (loop ? Array.from({ length: N * REPEAT }, (_, i) => values[i % N]) : values), [loop, values]);

  const indexOf = (v: number) => (loop ? mid * N : 0) + Math.max(0, values.indexOf(v));
  const clampIdx = (y: number) => Math.max(0, Math.min(list.length - 1, Math.round(y / ITEM)));
  const valueAtIdx = (i: number) => values[i % N];

  useEffect(() => {
    const t = setTimeout(() => ref.current?.scrollTo({ y: indexOf(value) * ITEM, animated: false }), 0);
    return () => clearTimeout(t);
  }, []);

  const settle = (y: number, recenter: boolean) => {
    const i = clampIdx(y);
    onChange(valueAtIdx(i));
    // 멈춘 뒤 가운데 묶음으로 조용히 옮겨 두면 어느 방향으로든 계속 돌릴 수 있다.
    if (loop && recenter && Math.abs(i - mid * N) > N) {
      ref.current?.scrollTo({ y: (mid * N + (i % N)) * ITEM, animated: false });
    }
  };

  return (
    <View style={[s.wheel, { width }]}>
      <View pointerEvents="none" style={s.band} />
      <ScrollView
        ref={ref}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingVertical: ITEM * 2 }}
        onScroll={(e) => setLive(valueAtIdx(clampIdx(e.nativeEvent.contentOffset.y)))}
        onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.y, true)}
        onScrollEndDrag={(e) => settle(e.nativeEvent.contentOffset.y, false)}
      >
        {list.map((v, i) => (
          <View key={i} style={s.item}>
            <Text style={[s.num, v === live && s.numOn]}>{fmt(v)}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wheel: { height: ITEM * 5 },
  band: { position: 'absolute', left: 0, right: 0, top: ITEM * 2, height: ITEM, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)' },
  item: { height: ITEM, alignItems: 'center', justifyContent: 'center' },
  num: { fontSize: 24, color: '#8e8e93', fontVariant: ['tabular-nums'] },
  numOn: { fontSize: 30, color: C.text, fontWeight: '700' },
});
