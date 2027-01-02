import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { formatRupiah } from '../lib/money';
import { C } from '../theme';
import { s } from './ui';

export type Slice = { label: string; value: number; color: string };

export function Donut({ data, total }: { data: Slice[]; total: number }) {
  let angle = -Math.PI / 2;
  const point = (a: number) => `${90 + 90 * Math.cos(a)} ${90 + 90 * Math.sin(a)}`;
  return (
    <View style={{ alignSelf: 'center', width: 180, height: 180, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={180} height={180} style={{ position: 'absolute' }}>
        {data.length === 1 ? <Circle cx={90} cy={90} r={90} fill={data[0].color} /> : data.map((d) => {
          const from = angle;
          angle += (d.value / total) * Math.PI * 2;
          return <Path key={d.label} fill={d.color} d={`M90 90 L${point(from)} A90 90 0 ${angle - from > Math.PI ? 1 : 0} 1 ${point(angle)} Z`} />;
        })}
        <Circle cx={90} cy={90} r={62} fill={C.card} />
      </Svg>
      <Text style={s.muted}>Total</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[s.h2, s.number, { maxWidth: 110 }]}>{formatRupiah(total)}</Text>
    </View>
  );
}

/** Satu bar yang dibagi dua. */
export function SplitBar({ left, right }: { left: Slice; right: Slice }) {
  const total = left.value + right.value;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', height: 16, borderRadius: 8, overflow: 'hidden', backgroundColor: C.surface }}>
        {total > 0 && [left, right].map((d) => <View key={d.label} style={{ flex: d.value, backgroundColor: d.color }} />)}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        {[left, right].map((d) => (
          <View key={d.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: d.color }} />
            <Text style={[s.muted, s.number, { flexShrink: 1 }]}>{d.label} {formatRupiah(d.value)}{total ? ` (${Math.round((d.value / total) * 100)}%)` : ''}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Grafik garis; tekan sebuah titik untuk melihat nilainya. */
export function LineChart({ points }: { points: { label: string; value: number }[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  if (!points.length) return <Text style={s.muted}>No data yet.</Text>;
  const W = 300, H = 140, max = Math.max(1, ...points.map((p) => p.value));
  const x = (i: number) => (points.length === 1 ? W / 2 : 22 + (i * (W - 44)) / (points.length - 1));
  const y = (v: number) => H - 22 - (v / max) * (H - 36);
  const step = points.length > 12 ? Math.ceil(points.length / 5) : points.length > 7 ? 2 : 1;
  const chosen = picked !== null ? points[picked] : undefined;
  return (
    <View>
      <Text style={[s.muted, s.number]}>{chosen ? `${chosen.label}: ${formatRupiah(chosen.value)}` : `Highest ${formatRupiah(Math.max(0, ...points.map((p) => p.value)))} · tap a point`}</Text>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Line x1={8} y1={y(0)} x2={W - 8} y2={y(0)} stroke={C.border} />
        <Polyline fill="none" stroke={C.primary} strokeWidth={2.5} points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
        {points.map((p, i) => <Circle key={i} cx={x(i)} cy={y(p.value)} r={picked === i ? 5 : 2.5} fill={C.primary} />)}
        {points.map((p, i) => i % step === 0 ? <SvgText key={`t${i}`} x={x(i)} y={H - 6} fontSize={11} fill={C.muted} textAnchor="middle">{p.label}</SvgText> : null)}
        {points.map((_, i) => <Rect key={`h${i}`} x={x(i) - (W - 44) / points.length / 2} y={0} width={(W - 44) / points.length} height={H} fill="transparent" onPress={() => setPicked(i)} />)}
      </Svg>
    </View>
  );
}
