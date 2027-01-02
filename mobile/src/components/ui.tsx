import Ionicons from '@expo/vector-icons/Ionicons';
import React, { forwardRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Appearance, Easing, Pressable, StyleSheet, Text, TextInput, View,
  type AccessibilityRole, type PressableProps, type StyleProp, type TextInputProps, type ViewStyle,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { CATEGORIES, METHODS, timeLabel, type Expense, type IconName, type Member } from '../lib/data';
import { formatRupiah } from '../lib/money';
import { BRAND, C, CATEGORY_COLORS, THEMES, tint, type ThemeName } from '../theme';
import { dur, reduceMotion } from './motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Dasar semua elemen yang bisa ditekan: mengecil sedikit saat disentuh. */
export function PressableScale({ style, onPressIn, onPressOut, children, ...props }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      onPressIn={(e) => { Animated.timing(scale, { toValue: reduceMotion() ? 1 : 0.97, duration: dur(100), useNativeDriver: true }).start(); onPressIn?.(e); }}
      onPressOut={(e) => { Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start(); onPressOut?.(e); }}
      style={[style, { transform: [{ scale }] }]}>
      {children}
    </AnimatedPressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

/** Kartu berwarna (gradasi + hiasan lingkaran) untuk angka utama tiap layar. */
export function Hero({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  // Ukuran diukur sendiri: persentase pada SVG di Android menyisakan tepi kanan dan bawah.
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <View style={[s.heroCard, style]} onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      {size.width > 0 && (
        <Svg style={{ position: 'absolute', top: 0, left: 0 }} width={size.width} height={size.height}>
          <Defs>
            <LinearGradient id="hero" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={C.heroFrom} />
              <Stop offset="1" stopColor={C.heroTo} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={size.width} height={size.height} fill="url(#hero)" />
        </Svg>
      )}
      <Svg style={{ position: 'absolute', top: -30, right: -30 }} width={140} height={140}><Circle cx={70} cy={70} r={70} fill={C.onPrimary} opacity={0.1} /></Svg>
      <Svg style={{ position: 'absolute', bottom: -40, left: -20 }} width={110} height={110}><Circle cx={55} cy={55} r={55} fill={C.onPrimary} opacity={0.08} /></Svg>
      {children}
    </View>
  );
}

/** Judul kartu dengan ikon berwarna. */
export function SectionTitle({ icon, title, color, right }: { icon: IconName; title: string; color?: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <IconCircle icon={icon} color={color ?? C.accent} size={32} />
      <Text style={[s.h2, { flex: 1 }]}>{title}</Text>
      {right}
    </View>
  );
}

/** Cowok biru, cewek pink, sama di semua tema dan di kedua HP. */
export function personColor(members: Member[], id: string) {
  const pink = { color: C.personA, soft: C.personASoft };
  const blue = { color: C.personB, soft: C.personBSoft };
  const me = members.find((m) => m.user_id === id);
  if (!me) return { color: C.muted, soft: C.surface };
  const other = members.find((m) => m.user_id !== id);
  const second = !!other && other.user_id < id;
  // Keduanya memilih gender yang sama: orang kedua diberi ungu agar tetap bisa dibedakan.
  if (me.gender && me.gender === other?.gender && second) return { color: C.accentText, soft: C.accentSoft };
  if (me.gender) return me.gender === 'female' ? pink : blue;
  if (other?.gender) return other.gender === 'female' ? blue : pink;
  return second ? blue : pink;
}

/** Dua tombol sama besar untuk memilih orang, dengan warnanya masing-masing. */
export function PersonPicker({ members, value, onChange }: { members: Member[]; value: string; onChange: (id: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, flex: 1 }}>
      {members.map((m) => {
        const person = personColor(members, m.user_id);
        const active = m.user_id === value;
        return (
          <PressableScale key={m.user_id} onPress={() => onChange(m.user_id)} accessibilityRole="radio" accessibilityState={{ checked: active }} accessibilityLabel={m.name}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderRadius: 14, paddingHorizontal: 8,
              borderWidth: 2, borderColor: active ? person.color : C.border, backgroundColor: active ? person.soft : C.card }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: person.color }} />
            <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ color: C.text, fontWeight: active ? '800' : '600', fontSize: 13, flexShrink: 1 }}>{m.name}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

export type ButtonKind = 'primary' | 'secondary' | 'text' | 'danger' | 'dangerSolid';
export function Button({ title, onPress, busy, disabled, kind = 'primary', icon, style }: {
  title: string; onPress: () => void; busy?: boolean; disabled?: boolean; kind?: ButtonKind; icon?: IconName; style?: StyleProp<ViewStyle>;
}) {
  // dangerSolid: tulisan memakai warna latar layar supaya tetap terbaca di tema gelap.
  const color = disabled ? C.muted : kind === 'primary' ? C.onPrimary : kind === 'dangerSolid' ? C.bg : kind === 'danger' ? C.danger : C.accentText;
  const background = disabled ? C.surface : kind === 'primary' ? C.primary : kind === 'secondary' ? C.accentSoft : kind === 'danger' ? C.primarySoft : kind === 'dangerSolid' ? C.danger : 'transparent';
  return (
    <PressableScale disabled={busy || disabled} onPress={onPress} accessibilityState={{ disabled: !!(busy || disabled), busy: !!busy }}
      style={[s.button, { backgroundColor: background }, style]}>
      {busy ? <ActivityIndicator color={color} /> : (
        <>
          {icon && <Ionicons name={icon} size={18} color={color} />}
          <Text maxFontSizeMultiplier={1.3} style={{ color, fontWeight: '700', fontSize: 15, textAlign: 'center', flexShrink: 1 }}>{title}</Text>
        </>
      )}
    </PressableScale>
  );
}

export function IconButton({ icon, label, onPress, color, size = 24, disabled, style, role }: {
  icon: IconName; label: string; onPress: () => void; color?: string; size?: number; disabled?: boolean; style?: StyleProp<ViewStyle>; role?: AccessibilityRole;
}) {
  return (
    <PressableScale onPress={onPress} disabled={disabled} accessibilityLabel={label} accessibilityRole={role ?? 'button'} style={[s.iconButton, style]}>
      <Ionicons name={icon} size={size} color={color ?? C.text} />
    </PressableScale>
  );
}

export type InputRef = React.ComponentRef<typeof TextInput>;

export const TextField = forwardRef<InputRef, TextInputProps & {
  label?: string; error?: string; onClear?: () => void; right?: React.ReactNode; icon?: IconName;
}>(function TextField({ label, error, onClear, right, icon, style, onFocus, onBlur, ...props }, ref) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 4 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <View style={[s.inputBox, focused && { borderColor: C.primary }, !!error && { borderColor: C.danger }]}>
        {icon && <Ionicons name={icon} size={20} color={C.muted} />}
        <TextInput ref={ref} placeholderTextColor={C.placeholder} accessibilityLabel={label ?? props.placeholder}
          style={[s.input, style]} onFocus={(e) => { setFocused(true); onFocus?.(e); }} onBlur={(e) => { setFocused(false); onBlur?.(e); }} {...props} />
        {onClear && !!props.value && <IconButton icon="close-circle" label="Clear" size={18} color={C.muted} onPress={onClear} style={{ minWidth: 32 }} />}
        {right}
      </View>
      {!!error && <Text style={{ color: C.danger, fontSize: 13 }}>{error}</Text>}
    </View>
  );
});

export function SegmentedControl<T extends string>({ options, value, onChange, disabled }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; disabled?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const item = width / options.length;
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(x, { toValue: index * item, duration: dur(200), useNativeDriver: true }).start();
  }, [index, item, x]);
  return (
    <View style={[s.segment, disabled && { opacity: 0.6 }]}>
      <View style={{ flexDirection: 'row' }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && <Animated.View style={[s.segmentThumb, { width: item, transform: [{ translateX: x }] }]} />}
        {options.map((o) => (
          <Pressable key={o.value} disabled={disabled} onPress={() => onChange(o.value)} accessibilityRole="tab"
            accessibilityState={{ selected: o.value === value }} style={s.segmentItem}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ color: o.value === value ? C.onPrimary : C.text, fontWeight: '600', fontSize: 13 }}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function IconCircle({ icon, color, size = 40 }: { icon: IconName; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tint(color), alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={size / 2} color={color} />
    </View>
  );
}

export function Avatar({ name, size = 40, colors }: { name: string; size?: number; colors?: { color: string; soft: string } }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors?.soft ?? C.primarySoft, borderWidth: colors ? 2 : 0, borderColor: colors?.color, alignItems: 'center', justifyContent: 'center' }}>
      <Text maxFontSizeMultiplier={1} style={{ color: C.text, fontWeight: '800', fontSize: size * 0.4 }}>{(name.trim()[0] ?? '?').toUpperCase()}</Text>
    </View>
  );
}

export function ListRow({ icon, iconColor, left, title, subtitle, value, valueColor, onPress, onLongPress, right, badge }: {
  badge?: string;
  icon?: IconName; iconColor?: string; left?: React.ReactNode; title: string; subtitle?: string;
  value?: string; valueColor?: string; onPress?: () => void; onLongPress?: () => void; right?: React.ReactNode;
}) {
  return (
    <PressableScale onPress={onPress} onLongPress={onLongPress} disabled={!onPress && !onLongPress} style={s.row}>
      {left ?? (icon && <IconCircle icon={icon} color={iconColor ?? C.accent} />)}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: C.text, fontSize: 15, fontWeight: '600' }}>{title}</Text>
        {badge ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text maxFontSizeMultiplier={1.1} style={s.badge}>{badge}</Text>
            <Text numberOfLines={1} style={[s.muted, { flexShrink: 1 }]}>{subtitle}</Text>
          </View>
        ) : !!subtitle && <Text numberOfLines={3} style={s.muted}>{subtitle}</Text>}
      </View>
      {!!value && <Text style={[s.number, { color: valueColor ?? C.text, fontWeight: '700', fontSize: 15 }]}>{value}</Text>}
      {right}
    </PressableScale>
  );
}

export function FadeIn({ children, enabled = true }: { children: React.ReactNode; enabled?: boolean }) {
  const v = useRef(new Animated.Value(enabled ? 0 : 1)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: dur(250), useNativeDriver: true }).start(); }, [v]);
  return <Animated.View style={{ opacity: v }}>{children}</Animated.View>;
}

export function ExpenseRow({ item, onPress, onLongPress }: { item: Expense; onPress: () => void; onLongPress?: () => void }) {
  const category = CATEGORIES[item.category];
  const date = new Date(item.spent_at);
  // Hanya transaksi yang baru saja dibuat yang dianimasikan.
  const isNew = !!item.created_at && Date.now() - new Date(item.created_at).getTime() < 8000;
  return (
    <FadeIn enabled={isNew}>
      <ListRow icon={category.icon} iconColor={CATEGORY_COLORS[item.category]} title={item.name}
        badge={item.type === 'dating' ? 'Dating' : undefined}
        subtitle={`${timeLabel(date)} · ${METHODS[item.method]?.label ?? 'Other'}`}
        value={formatRupiah(item.amount)} onPress={onPress} onLongPress={onLongPress} />
    </FadeIn>
  );
}

/** Satu komponen untuk semua progres; lebar bergerak dari nilai lama ke baru. */
export function ProgressBar({ actual, planned, color, caption = true }: { actual: number; planned: number; color?: string; caption?: boolean }) {
  const ratio = planned ? actual / planned : actual ? 2 : 0;
  const isGoal = !!color; // progres tabungan: melewati target itu bagus
  const fill = color ?? (ratio > 1 ? C.danger : ratio >= 0.8 ? C.warning : C.accent);
  const width = useRef(new Animated.Value(0)).current;
  const target = Math.max(0, Math.min(1, ratio));
  useEffect(() => {
    Animated.timing(width, { toValue: target, duration: dur(450), easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [target, width]);
  return (
    <View style={{ gap: 4 }}>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }} style={s.track}>
        <Animated.View style={{ height: 8, borderRadius: 4, backgroundColor: fill, width: width.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
      </View>
      {caption && (
        <Text style={[s.muted, s.number, !isGoal && ratio > 1 && { color: C.danger }]}>
          {formatRupiah(actual)} of {formatRupiah(planned)} · {isGoal ? `${Math.round(target * 100)}%` : ratio > 1 ? `over by ${formatRupiah(actual - planned)}` : `left ${formatRupiah(planned - actual)}`}
        </Text>
      )}
    </View>
  );
}

export function Skeleton({ rows = 3, height = 56 }: { rows?: number; height?: number }) {
  return (
    <View accessibilityLabel="Loading" style={{ gap: 8 }}>
      {Array.from({ length: rows }, (_, i) => <View key={i} style={{ height, borderRadius: 16, backgroundColor: C.surface }} />)}
    </View>
  );
}

export function EmptyState({ icon, text, action, onAction }: { icon: IconName; text: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
      <IconCircle icon={icon} color={C.accent} size={64} />
      <Text style={[s.muted, { textAlign: 'center', fontSize: 15 }]}>{text}</Text>
      {action && onAction && <Button kind="secondary" title={action} onPress={onAction} style={{ paddingHorizontal: 24 }} />}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message?: string | null; onRetry: () => void }) {
  if (!message) return null;
  return (
    <View style={[s.card, { borderColor: C.danger }]}>
      <Text style={{ color: C.danger, fontSize: 15 }}>{message}</Text>
      <Button kind="secondary" title="Retry" onPress={onRetry} />
    </View>
  );
}

export const ErrorText = ({ children }: { children?: string | null }) =>
  children ? <Text style={{ color: C.danger, fontSize: 13 }}>{children}</Text> : null;

/** < Judul >, judul di tengah. */
export function Switcher({ title, onPrevious, onNext, color }: { title: string; onPrevious: () => void; onNext: () => void; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconButton icon="chevron-back" label="Previous" color={color} onPress={onPrevious} />
      <Text numberOfLines={1} style={[s.h2, { flex: 1, textAlign: 'center' }, color ? { color } : null]}>{title}</Text>
      <IconButton icon="chevron-forward" label="Next" color={color} onPress={onNext} />
    </View>
  );
}

// Punya baris sendiri di bawah daftar, jadi tidak pernah menutupi isi.
export function Fab({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityLabel={label} style={s.fab}>
      <Ionicons name="add" size={30} color={C.onPrimary} />
    </PressableScale>
  );
}

const makeStyles = () => StyleSheet.create({
  screen: { padding: 16, gap: 16, paddingBottom: 32 },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 16, gap: 8, borderWidth: 1, borderColor: C.border },
  heroCard: { borderRadius: 24, padding: 16, gap: 4, overflow: 'hidden', backgroundColor: C.heroFrom },
  onHero: { color: C.onPrimary },
  floating: { shadowColor: C.shadow, shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  button: { flexDirection: 'row', gap: 8, borderRadius: 14, minHeight: 48, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  iconButton: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  label: { color: C.muted, fontSize: 13, fontWeight: '600' },
  inputBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 14, paddingHorizontal: 12, minHeight: 48 },
  input: { flex: 1, minWidth: 0, color: C.text, fontSize: 15, paddingVertical: 8 },
  segment: { backgroundColor: C.surface, borderRadius: 14, padding: 4 },
  segmentThumb: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: 10, backgroundColor: C.primary },
  segmentItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, minHeight: 56 },
  track: { height: 8, borderRadius: 4, backgroundColor: C.surface, overflow: 'hidden' },
  fab: { alignSelf: 'flex-end', marginRight: 16, marginVertical: 6, width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: C.primary, shadowColor: C.shadow, shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  badge: { color: C.text, backgroundColor: C.primarySoft, borderRadius: 6, paddingHorizontal: 6, overflow: 'hidden', fontSize: 11, fontWeight: '700' },
  hero: { fontSize: 36, fontWeight: '800', color: C.text, fontVariant: ['tabular-nums'] },
  h1: { fontSize: 20, fontWeight: '700', color: C.text },
  h2: { fontSize: 16, fontWeight: '700', color: C.text },
  body: { fontSize: 15, color: C.text },
  muted: { fontSize: 13, color: C.muted },
  number: { fontVariant: ['tabular-nums'] },
});

export const s = makeStyles();

export function applyTheme(name: ThemeName | 'brand') {
  Object.assign(C, name === 'brand' ? BRAND : THEMES[name]);
  Object.assign(s, makeStyles());
  Appearance.setColorScheme?.(C.dark ? 'dark' : 'light'); // dialog dan date picker ikut gelap (tidak ada di web)
}

