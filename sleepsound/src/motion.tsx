import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

/** 0↔1을 오가며 계속 반복하는 값(숨 쉬는 모션용). */
export function useLoop(duration: number) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, []);
  return v;
}

/** 천천히 커졌다 작아지는 숨 쉬기. */
export function Breathe({ children, amp = 0.035, dur = 3000 }: { children: React.ReactNode; amp?: number; dur?: number }) {
  const v = useLoop(dur);
  return <Animated.View style={{ transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + amp] }) }] }}>{children}</Animated.View>;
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
