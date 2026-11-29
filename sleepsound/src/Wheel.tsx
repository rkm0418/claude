import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { C } from './theme';

export const ITEM = 48;

/** 위아래로 돌려 고르는 숫자 휠. 가운데 칸이 선택값. */
export function Wheel({ count, step = 1, value, onChange }: {
  count: number; step?: number; value: number; onChange: (v: number) => void;
}) {
  const ref = useRef<ScrollViewInstance>(null);
  const items = Array.from({ length: count }, (_, i) => i * step);
  const [live, setLive] = useState(value);

  useEffect(() => {
    const idx = Math.round(value / step);
    const t = setTimeout(() => ref.current?.scrollTo({ y: idx * ITEM, animated: false }), 0);
    return () => clearTimeout(t);
  }, []);

  const indexAt = (y: number) => Math.max(0, Math.min(count - 1, Math.round(y / ITEM)));

  return (
    <View style={s.wheel}>
      <View pointerEvents="none" style={s.band} />
      <ScrollView
        ref={ref}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingVertical: ITEM * 2 }}
        onScroll={(e) => setLive(indexAt(e.nativeEvent.contentOffset.y) * step)}
        onMomentumScrollEnd={(e) => onChange(indexAt(e.nativeEvent.contentOffset.y) * step)}
        onScrollEndDrag={(e) => onChange(indexAt(e.nativeEvent.contentOffset.y) * step)}
      >
        {items.map((v) => (
          <View key={v} style={s.item}>
            <Text style={[s.num, v === live && s.numOn]}>{String(v).padStart(2, '0')}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wheel: { height: ITEM * 5, width: 76 },
  band: { position: 'absolute', left: 0, right: 0, top: ITEM * 2, height: ITEM, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)' },
  item: { height: ITEM, alignItems: 'center', justifyContent: 'center' },
  num: { fontSize: 26, color: '#8e8e93', fontVariant: ['tabular-nums'] },
  numOn: { fontSize: 34, color: C.text, fontWeight: '700' },
});
