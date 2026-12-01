import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Text } from './ui';
import { C } from './theme';

export const ITEM = 44;
const REPEAT = 11; // loop 휠은 값을 이만큼 이어 붙이고 가운데에서 시작한다
const THETA = (28 * Math.PI) / 180; // 숫자 한 칸이 원기둥을 도는 각도
const R = ITEM / THETA; // 원기둥 반지름: 가운데 근처에서 칸 간격이 ITEM이 되도록

/**
 * 가로로 누운 원기둥을 돌리는 느낌의 숫자 휠(드럼 피커). 가운데 칸이 선택값.
 * 중심에서 멀수록 곡면을 따라 기울어지고(rotateX) 작아지며 흐려진다.
 * loop면 끝(12)에서 처음(1)으로 끝없이 돈다.
 */
export function Wheel({ values, value, onChange, format, width = 76, loop = false }: {
  values: number[]; value: number; onChange: (v: number) => void; format?: (v: number) => string; width?: number; loop?: boolean;
}) {
  const N = values.length;
  const mid = Math.floor(REPEAT / 2);
  const fmt = format ?? ((v: number) => String(v).padStart(2, '0'));
  const list = useMemo(() => (loop ? Array.from({ length: N * REPEAT }, (_, i) => values[i % N]) : values), [loop, values]);
  const indexOf = (v: number) => (loop ? mid * N : 0) + Math.max(0, values.indexOf(v));
  const clampIdx = (y: number) => Math.max(0, Math.min(list.length - 1, Math.round(y / ITEM)));
  const valueAtIdx = (i: number) => values[i % N];

  const scrollY = useRef(new Animated.Value(indexOf(value) * ITEM)).current;
  const curY = useRef(indexOf(value) * ITEM);
  const committed = useRef(value); // 마지막으로 사용자가 멈춘(또는 맞춰진) 값
  const ref = useRef<{ scrollTo: (o: { y: number; animated: boolean }) => void } | null>(null);

  useEffect(() => {
    const id = scrollY.addListener(({ value: y }) => {
      curY.current = y;
    });
    const t = setTimeout(() => ref.current?.scrollTo({ y: indexOf(value) * ITEM, animated: false }), 0);
    return () => {
      scrollY.removeListener(id);
      clearTimeout(t);
    };
  }, []);

  // 프리셋 적용처럼 바깥에서 값이 바뀌면 드럼이 돌아서 그 값으로 간다(loop는 가까운 쪽으로).
  useEffect(() => {
    if (value === committed.current) return;
    committed.current = value;
    const pos = Math.max(0, values.indexOf(value));
    let target = pos;
    if (loop) {
      const cycle = Math.round((curY.current / ITEM - pos) / N);
      target = Math.max(0, Math.min(list.length - 1, cycle * N + pos));
    }
    ref.current?.scrollTo({ y: target * ITEM, animated: true });
  }, [value]);

  const settle = (y: number, recenter: boolean) => {
    const i = clampIdx(y);
    committed.current = valueAtIdx(i);
    onChange(valueAtIdx(i));
    // 멈춘 뒤 가운데 묶음으로 조용히 옮겨 두면 어느 방향으로든 계속 돌릴 수 있다.
    if (loop && recenter && Math.abs(i - mid * N) > N) {
      ref.current?.scrollTo({ y: (mid * N + (i % N)) * ITEM, animated: false });
    }
  };

  // 칸마다 "중심에서 d칸 떨어졌을 때"의 모양을 미리 계산해 둔다(네이티브에서 스크롤 값만으로 갱신).
  const shapes = useMemo(() => {
    const ds: number[] = [];
    for (let k = 6; k >= -6; k--) ds.push(k * 0.5); // 3 → -3 (스크롤 y는 오름차순)
    return list.map((_, i) => {
      const input = ds.map((d) => i * ITEM - d * ITEM);
      const a = (d: number) => d * THETA;
      return {
        opacity: { inputRange: input, outputRange: ds.map((d) => Math.pow(Math.max(0, Math.cos(a(d))), 2)) },
        translateY: { inputRange: input, outputRange: ds.map((d) => R * Math.sin(a(d)) - d * ITEM) },
        rotateX: { inputRange: input, outputRange: ds.map((d) => `${(-a(d) * 180) / Math.PI}deg`) },
        scale: { inputRange: input, outputRange: ds.map((d) => 1 + 0.12 * Math.max(0, 1 - Math.abs(d))) },
      };
    });
  }, [list]);

  return (
    <View style={[s.wheel, { width }]}>
      <View pointerEvents="none" style={s.band} />
      <Animated.ScrollView
        ref={ref as never}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingVertical: ITEM * 2 }}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.y, true)}
        onScrollEndDrag={(e) => settle(e.nativeEvent.contentOffset.y, false)}
      >
        {list.map((v, i) => {
          const sh = shapes[i];
          return (
            <Animated.View
              key={i}
              style={[
                s.item,
                {
                  opacity: scrollY.interpolate({ ...sh.opacity, extrapolate: 'clamp' }),
                  transform: [
                    { perspective: 520 },
                    { translateY: scrollY.interpolate({ ...sh.translateY, extrapolate: 'clamp' }) },
                    { rotateX: scrollY.interpolate({ ...sh.rotateX, extrapolate: 'clamp' }) },
                    { scale: scrollY.interpolate({ ...sh.scale, extrapolate: 'clamp' }) },
                  ],
                },
              ]}
            >
              <Text style={s.num} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{fmt(v)}</Text>
            </Animated.View>
          );
        })}
      </Animated.ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wheel: { height: ITEM * 5, overflow: 'hidden' },
  band: { position: 'absolute', left: 0, right: 0, top: ITEM * 2, height: ITEM, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)' },
  item: { height: ITEM, alignItems: 'center', justifyContent: 'center' },
  num: { fontSize: 28, color: C.text, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
