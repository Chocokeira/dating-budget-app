import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useToast } from '../components/snackbar';
import { PressableScale, s } from '../components/ui';
import { friendlyError } from '../lib/data';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C, THEMES, THEME_LABELS, themeFor, type ThemeName } from '../theme';

const NAMES = Object.keys(THEMES) as ThemeName[];

/** Versi ringkas (lingkaran) untuk form daftar. */
export function ThemePicker({ value, onChange }: { value: ThemeName; onChange: (t: ThemeName) => void }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {NAMES.map((name) => {
        const fill = name === 'dark' ? THEMES.dark.bg : THEMES[name].primary;
        return (
          <PressableScale key={name} onPress={() => onChange(name)} accessibilityRole="radio" accessibilityLabel={`${THEME_LABELS[name]} theme`}
            accessibilityState={{ checked: value === name }} style={{ flex: 1, alignItems: 'center', gap: 4, minHeight: 72 }}>
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: fill, borderWidth: value === name ? 3 : 1, borderColor: value === name ? C.text : C.border, alignItems: 'center', justifyContent: 'center' }}>
              {value === name && <Ionicons name="checkmark" size={24} color={C.onPrimary} />}
            </View>
            <Text maxFontSizeMultiplier={1.2} style={s.muted}>{THEME_LABELS[name]}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

/** Disimpan di akun, sehingga ikut saat login di HP lain. */
export function AppearanceScreen() {
  const { session } = useApp();
  const toast = useToast();
  const current = themeFor(session?.user.user_metadata);

  async function save(theme: ThemeName) {
    const { error } = await supabase.auth.updateUser({ data: { theme } });
    toast(error ? friendlyError(error) : 'Theme saved');
  }

  return (
    <ScrollView contentContainerStyle={[s.screen, { gap: 12 }]}>
      {NAMES.map((name) => {
        const t = THEMES[name];
        const active = current === name;
        return (
          // Tiap kartu digambar dengan warna temanya sendiri, sebagai pratinjau.
          <PressableScale key={name} onPress={() => save(name)} accessibilityRole="radio" accessibilityLabel={`${THEME_LABELS[name]} theme`}
            accessibilityState={{ checked: active }}
            style={{ backgroundColor: t.bg, borderRadius: 20, padding: 16, gap: 12, borderWidth: active ? 3 : 1, borderColor: active ? C.primary : C.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[s.h2, { flex: 1, color: t.text }]}>{THEME_LABELS[name]}</Text>
              {active && <Ionicons name="checkmark-circle" size={24} color={t.primary} />}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[t.primary, t.accent, t.primarySoft, t.accentSoft, t.card, t.text].map((color, i) => (
                <View key={i} style={{ flex: 1, height: 36, borderRadius: 10, backgroundColor: color, borderWidth: 1, borderColor: t.border }} />
              ))}
            </View>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}
