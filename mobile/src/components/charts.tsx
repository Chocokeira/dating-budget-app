import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Path, Polyline, Line, Text as SvgText } from 'react-native-svg';
import { C } from '../theme';
import { formatRupiah } from '../lib/money';

export const PALETTE = ['#E4608C', '#9B7EDE', '#F4A261', '#5FB6A8', '#6C9BD2', '#C9A227'];
export type Slice = { label: string; value: number; color: string };

export function Pie({ data }: { data: Slice[] }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  let angle = -Math.PI / 2;
  const point = (a: number) => `${80 + 80 * Math.cos(a)} ${80 + 80 * Math.sin(a)}`;
  return (
    <View style={{ alignItems: 'center', gap: 10 }}>
      <Svg width={160} height={160}>
        {data.length === 1 ? <Circle cx={80} cy={80} r={80} fill={data[0].color} /> : data.map((d) => {
          const from = angle;
          angle += (d.value / total) * Math.PI * 2;
          return <Path key={d.label} fill={d.color} d={`M80 80 L${point(from)} A80 80 0 ${angle - from > Math.PI ? 1 : 0} 1 ${point(angle)} Z`} />;
        })}
        <Circle cx={80} cy={80} r={42} fill="#fff" />
      </Svg>
      <View style={{ alignSelf: 'stretch', gap: 4 }}>
        {data.map((d) => (
          <View key={d.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: d.color }} />
            <Text style={{ flex: 1, color: C.text }}>{d.label}</Text>
            <Text style={{ color: C.text, fontWeight: '700' }}>{formatRupiah(d.value)} ({Math.round((d.value / total) * 100)}%)</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Bar horizontal: mudah dibaca di layar sempit. */
export function Bars({ data }: { data: Slice[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={{ gap: 8 }}>
      {data.map((d) => (
        <View key={d.label} style={{ gap: 3 }}>
          <Text style={{ color: C.text }}>{d.label}: {formatRupiah(d.value)}</Text>
          <View style={{ height: 12, borderRadius: 6, width: `${(d.value / max) * 100}%`, minWidth: d.value ? 6 : 0, backgroundColor: d.color }} />
        </View>
      ))}
    </View>
  );
}

export function LineChart({ points }: { points: { label: string; value: number }[] }) {
  const W = 300, H = 140, max = Math.max(1, ...points.map((p) => p.value));
  const x = (i: number) => 8 + (i * (W - 16)) / Math.max(1, points.length - 1);
  const y = (v: number) => H - 22 - (v / max) * (H - 36);
  const step = Math.ceil(points.length / 7);
  return (
    <View>
      <Text style={{ color: C.muted, fontSize: 12 }}>Tertinggi {formatRupiah(Math.max(0, ...points.map((p) => p.value)))}</Text>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Line x1={8} y1={y(0)} x2={W - 8} y2={y(0)} stroke={C.pinkSoft} />
        <Polyline fill="none" stroke={C.pink} strokeWidth={2.5} points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
        {points.map((p, i) => <Circle key={i} cx={x(i)} cy={y(p.value)} r={2.5} fill={C.pink} />)}
        {points.map((p, i) => i % step === 0 ? <SvgText key={`t${i}`} x={x(i)} y={H - 6} fontSize={10} fill={C.muted} textAnchor="middle">{p.label}</SvgText> : null)}
      </Svg>
    </View>
  );
}
