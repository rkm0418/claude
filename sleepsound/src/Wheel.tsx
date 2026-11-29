import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { C } from './theme';

export const ITEM = 44;

/** 위아래로 돌려 고르는 휠. 가운데 칸이 선택값. */
export function Wheel({ values, value, onChange, format, width = 76 }: {
  values: number[]; value: number; onChange: (v: number) => void; format?: (v: number) => string; width?: number;
}) {
  const ref = useRef<ScrollViewInstance>(null);
  const [live, setLive] = useState(value);
  const fmt = format ?? ((v: number) => String(v).padStart(2, '0'));

  useEffect(() => {
    const idx = Math.max(0, values.indexOf(value));
    const t = setTimeout(() => ref.current?.scrollTo({ y: idx * ITEM, animated: false }), 0);
    return () => clearTimeout(t);
  }, []);

  const valueAt = (y: number) => values[Math.max(0, Math.min(values.length - 1, Math.round(y / ITEM)))];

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
        onScroll={(e) => setLive(valueAt(e.nativeEvent.contentOffset.y))}
        onMomentumScrollEnd={(e) => onChange(valueAt(e.nativeEvent.contentOffset.y))}
        onScrollEndDrag={(e) => onChange(valueAt(e.nativeEvent.contentOffset.y))}
      >
        {values.map((v) => (
          <View key={v} style={s.item}>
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
