import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { C } from '../theme';

/** Ilustrasi buatan sendiri: dua cangkir bersulang di bawah bulan, dengan uap berbentuk hati dan koin. Untuk latar gelap. */
export function BrandArt({ size = 220 }: { size?: number }) {
  return (
    // Dibungkus View supaya selalu tergambar di atas latar gradasi.
    <View style={{ alignSelf: 'center' }}>
      <Svg width={size} height={size * 0.75} viewBox="0 0 240 180">
        <Circle cx={120} cy={92} r={82} fill={C.onPrimary} opacity={0.08} />
        <Path d="M193 20 a22 22 0 1 0 22 32 a18 18 0 0 1 -22 -32 Z" fill={C.peach} />
        <Path d="M40 32 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3 Z" fill={C.peach} />
        <Circle cx={68} cy={18} r={2.5} fill={C.onPrimary} />
        <Circle cx={165} cy={40} r={2} fill={C.onPrimary} />
        <Circle cx={22} cy={78} r={2} fill={C.onPrimary} />
        <Path d="M120 74 C102 60 92 46 103 36 C110 30 118 35 120 43 C122 35 130 30 137 36 C148 46 138 60 120 74 Z" fill={C.warning} />
        <G transform="rotate(9 88 120)">
          <Path d="M60 104 C40 100 40 136 64 132" stroke={C.onPrimary} strokeWidth={9} fill="none" />
          <Path d="M58 90 H116 V128 Q116 154 87 154 Q58 154 58 128 Z" fill={C.onPrimary} />
          <Rect x={58} y={108} width={58} height={12} fill={C.personB} />
          <Path d="M76 80 q-7 -9 0 -18 M92 80 q-7 -9 0 -18" stroke={C.onPrimary} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.6} />
        </G>
        <G transform="rotate(-9 152 120)">
          <Path d="M180 104 C200 100 200 136 176 132" stroke={C.warning} strokeWidth={9} fill="none" />
          <Path d="M124 90 H182 V128 Q182 154 153 154 Q124 154 124 128 Z" fill={C.warning} />
          <Rect x={124} y={108} width={58} height={12} fill={C.onPrimary} />
          <Path d="M148 80 q7 -9 0 -18 M164 80 q7 -9 0 -18" stroke={C.onPrimary} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.6} />
        </G>
        <Rect x={26} y={162} width={188} height={5} rx={2.5} fill={C.onPrimary} opacity={0.35} />
        <G fill={C.warning} stroke={C.peach} strokeWidth={2}>
          <Rect x={192} y={152} width={28} height={9} rx={4.5} />
          <Rect x={192} y={143} width={28} height={9} rx={4.5} />
          <Rect x={22} y={152} width={26} height={9} rx={4.5} />
        </G>
      </Svg>
    </View>
  );
}
