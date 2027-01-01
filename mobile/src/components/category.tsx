import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Text, View } from 'react-native';
import { CATEGORIES, type Category } from '../lib/data';
import { C, CATEGORY_COLORS, tint } from '../theme';
import { haptic } from './motion';
import { IconCircle, PressableScale } from './ui';

/** Yang ditawarkan saat mencatat; "dating" hanya muncul untuk data lama. */
export const PICKABLE: Category[] = ['food_beverage', 'transportation', 'shopping', 'entertainment', 'others'];

export function CategoryGrid({ value, onChange, items = PICKABLE, columns = items.length }: {
  value: Category | null; onChange: (c: Category) => void; items?: Category[]; columns?: number;
}) {
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, i) => items.slice(i * columns, (i + 1) * columns));
  return (
    <View style={{ gap: 4 }}>
      {rows.map((row) => (
        <View key={row[0]} style={{ flexDirection: 'row', gap: 4 }}>
          {row.map((key) => {
            const color = CATEGORY_COLORS[key];
            const active = key === value;
            return (
              <PressableScale key={key} onPress={() => { haptic.tap(); onChange(key); }}
                accessibilityRole="radio" accessibilityState={{ checked: active }} accessibilityLabel={CATEGORIES[key].label}
                style={{ flex: 1, minHeight: 68, paddingVertical: 6, gap: 4, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderColor: active ? color : 'transparent', backgroundColor: active ? tint(color) : 'transparent' }}>
                <IconCircle icon={CATEGORIES[key].icon} color={color} size={36} />
                <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontSize: 11, color: C.text, fontWeight: active ? '700' : '400' }}>{CATEGORIES[key].short}</Text>
                {active && <Ionicons name="checkmark-circle" size={16} color={color} style={{ position: 'absolute', top: 0, right: 0 }} />}
              </PressableScale>
            );
          })}
          {Array.from({ length: columns - row.length }, (_, i) => <View key={i} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}
