import React, { useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { C, THEMES, shadow, type ThemeName } from '../theme';
import { CATEGORIES, dateLabel, type Expense } from '../lib/data';
import { formatRupiah } from '../lib/money';

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({ title, onPress, busy, kind = 'primary' }: { title: string; onPress: () => void; busy?: boolean; kind?: 'primary' | 'ghost' | 'danger' }) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true }).start();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable disabled={busy} onPress={onPress} onPressIn={() => to(0.96)} onPressOut={() => to(1)}
        style={[s.button, kind === 'ghost' && { backgroundColor: C.lavenderSoft }, kind === 'danger' && { backgroundColor: C.pinkSoft }]}>
        {busy ? <ActivityIndicator color={kind === 'primary' ? '#fff' : C.pink} />
          : <Text style={[s.buttonText, kind === 'ghost' && { color: C.accentText }, kind === 'danger' && { color: C.danger }]}>{title}</Text>}
      </Pressable>
    </Animated.View>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={C.muted} style={s.input} {...props} />
    </View>
  );
}

export function Chips<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => (
        <Pressable key={o.value} onPress={() => onChange(o.value)} style={[s.chip, value === o.value && { backgroundColor: C.pink }]}>
          <Text style={{ color: value === o.value ? '#fff' : C.text }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function ExpenseRow({ item, onPress }: { item: Expense; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={s.row}>
      <View style={s.icon}><Text style={{ fontSize: 20 }}>{CATEGORIES[item.category].emoji}</Text></View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: C.text, fontWeight: '600' }}>{item.name}</Text>
        <Text style={{ color: C.muted, fontSize: 12 }}>{dateLabel(new Date(item.spent_at))} · {item.type === 'dating' ? '💞 Dating' : '🔒 Personal'}</Text>
      </View>
      <Text style={{ color: C.text, fontWeight: '700' }}>{formatRupiah(item.amount)}</Text>
    </Pressable>
  );
}

export const ErrorText = ({ children }: { children?: string | null }) =>
  children ? <Text style={{ color: C.danger }}>{children}</Text> : null;

const makeStyles = () => StyleSheet.create({
  screen: { padding: 16, gap: 12, paddingBottom: 32 },
  card: { backgroundColor: C.card, borderRadius: 22, padding: 16, gap: 10, ...shadow },
  button: { backgroundColor: C.pink, borderRadius: 18, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  label: { color: C.muted, fontSize: 13, fontWeight: '600' },
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.pinkSoft, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, color: C.text, fontSize: 16 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: C.pinkSoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  icon: { width: 44, height: 44, borderRadius: 16, backgroundColor: C.lavenderSoft, alignItems: 'center', justifyContent: 'center' },
  h1: { fontSize: 24, fontWeight: '800', color: C.text },
  h2: { fontSize: 16, fontWeight: '700', color: C.text },
  muted: { color: C.muted },
});

export const s = makeStyles();

export function applyTheme(name: ThemeName) {
  Object.assign(C, THEMES[name]);
  Object.assign(s, makeStyles());
}
