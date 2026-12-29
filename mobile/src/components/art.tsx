import React, { useEffect, useRef } from 'react';
import { Animated, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { C } from '../theme';

/** Ilustrasi pasangan buatan sendiri. */
export function CoupleArt({ size = 220 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.8} viewBox="0 0 250 200" style={{ alignSelf: 'center' }}>
      <Circle cx={125} cy={105} r={90} fill={C.pinkSoft} />
      <Path d="M45 190 Q50 125 88 125 Q126 125 128 190 Z" fill="#9B7EDE" />
      <Path d="M122 190 Q124 125 162 125 Q200 125 205 190 Z" fill="#E4608C" />
      <Circle cx={90} cy={95} r={30} fill="#FFD9C2" />
      <Path d="M60 92 Q62 58 92 62 Q122 62 120 90 Q100 72 60 92 Z" fill="#43303A" />
      <Circle cx={160} cy={95} r={30} fill="#FFD9C2" />
      <Path d="M128 118 Q120 60 160 62 Q200 60 193 120 Q186 100 186 86 Q165 76 137 88 Q132 100 128 118 Z" fill="#7A4B5C" />
      <Path d="M82 100 q5 -6 10 0 M100 100 q4 -6 9 0 M142 100 q4 -6 9 0 M160 100 q5 -6 10 0" stroke="#43303A" strokeWidth={2.5} fill="none" />
      <Path d="M90 110 q8 8 16 0 M145 110 q8 8 16 0" stroke="#43303A" strokeWidth={2.5} fill="none" />
      <Path d="M125 45 C110 30 100 15 112 8 C119 5 124 10 125 15 C126 10 131 5 138 8 C150 15 140 30 125 45 Z" fill="#E4608C" />
    </Svg>
  );
}

export function FadeIn({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 350, useNativeDriver: true }).start(); }, [v]);
  return (
    <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }, style]}>
      {children}
    </Animated.View>
  );
}
