import React from 'react';
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';

// Gmarket Sans. 굵기마다 파일이 따로라서 fontWeight를 글꼴 이름으로 바꿔 쓴다.
export const FONT_FILES = {
  GmarketSansLight: require('../assets/fonts/GmarketSansTTFLight.ttf'),
  GmarketSansMedium: require('../assets/fonts/GmarketSansTTFMedium.ttf'),
  GmarketSansBold: require('../assets/fonts/GmarketSansTTFBold.ttf'),
};

function familyFor(weight: TextStyle['fontWeight']): string {
  const w = weight === 'bold' ? 700 : weight === undefined || weight === 'normal' ? 400 : Number(weight);
  if (w >= 700) return 'GmarketSansBold';
  if (w >= 500) return 'GmarketSansMedium';
  return 'GmarketSansLight';
}

function withFont(style: TextProps['style']) {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  if (flat.fontFamily) return flat; // 코드 표시처럼 직접 글꼴을 정한 곳은 그대로 둔다
  // fontWeight를 그대로 두면 안드로이드가 굵게 한 번 더 덧칠하므로 normal로 고정한다.
  return [flat, { fontFamily: familyFor(flat.fontWeight), fontWeight: 'normal' as const }];
}

export function Text({ style, ...rest }: TextProps) {
  return <RNText {...rest} style={withFont(style)} />;
}

export function TextInput({ style, ...rest }: TextInputProps) {
  return <RNTextInput {...rest} style={withFont(style)} />;
}
