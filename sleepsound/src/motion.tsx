import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

// 사인 곡선을 33점으로 근사해 둔다(끊김 없이 이어지는 둥둥 뜨는 움직임용).
const PHASE = Array.from({ length: 33 }, (_, i) => i / 32);

function useSine(period: number, amp: number, phase = 0) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(t, { toValue: 1, duration: period, easing: Easing.linear, useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [period]);
  return t.interpolate({ inputRange: PHASE, outputRange: PHASE.map((p) => Math.sin(2 * Math.PI * (p + phase)) * amp) });
}

/** 위아래·좌우가 서로 다른 느린 주기로 흔들려서 공중에 떠 있는 느낌을 준다. 크기는 변하지 않는다. */
export function useFloat(amp = 7, periodY = 5200, periodX = 7400) {
  return { y: useSine(periodY, amp), x: useSine(periodX, amp * 0.55, 0.25) };
}

export function Float({ children, amp = 7, periodY = 5200, periodX = 7400 }: { children: React.ReactNode; amp?: number; periodY?: number; periodX?: number }) {
  const f = useFloat(amp, periodY, periodX);
  return <Animated.View style={{ transform: [{ translateY: f.y }, { translateX: f.x }] }}>{children}</Animated.View>;
}

/** 달 뒤로 번져 나가며 사라지는 빛 고리. size는 달 지름. */
export function Halo({ size, rings = 2, period = 3600, strength = 0.28 }: { size: number; rings?: number; period?: number; strength?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: period, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [period]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {Array.from({ length: rings }, (_, i) => {
        const ph = Animated.modulo(Animated.add(v, i / rings), 1);
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: 1.5,
              borderColor: 'rgba(255,255,255,0.55)',
              opacity: ph.interpolate({ inputRange: [0, 1], outputRange: [strength, 0] }),
              transform: [{ scale: ph.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
            }}
          />
        );
      })}
    </View>
  );
}

const APressable = Animated.createAnimatedComponent(Pressable);

/** 누르면 살짝 눌렸다가 스프링으로 돌아오는 버튼. */
export function PressScale({ style, onPressIn, onPressOut, depth = 0.94, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; depth?: number }) {
  const v = useRef(new Animated.Value(1)).current;
  const to = (x: number) => Animated.spring(v, { toValue: x, speed: 40, bounciness: 6, useNativeDriver: true }).start();
  return (
    <APressable
      {...rest}
      onPressIn={(e) => {
        to(depth);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1);
        onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale: v }] }]}
    />
  );
}

/** 나타날 때 아래에서 떠오르며 서서히 보인다. */
export function FadeIn({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 450, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }, style]}>
      {children}
    </Animated.View>
  );
}

/** trigger()를 부르면 좌우로 흔들린다(틀렸을 때). */
export function useShake() {
  const v = useRef(new Animated.Value(0)).current;
  const trigger = () =>
    Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 60, useNativeDriver: true }),
      Animated.timing(v, { toValue: -1, duration: 90, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0.6, duration: 80, useNativeDriver: true }),
      Animated.timing(v, { toValue: -0.6, duration: 80, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  const style = { transform: [{ translateX: v.interpolate({ inputRange: [-1, 1], outputRange: [-12, 12] }) }] };
  return { style, trigger };
}
