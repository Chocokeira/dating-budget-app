import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useToast } from '../components/snackbar';
import { Card, PressableScale, s } from '../components/ui';
import { friendlyError } from '../lib/data';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C, THEMES, THEME_LABELS, themeFor, type ThemeName } from '../theme';

/** Lima lingkaran warna sama besar, centang pada yang aktif. */
export function ThemePicker({ value, onChange }: { value: ThemeName; onChange: (t: ThemeName) => void }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {(Object.keys(THEMES) as ThemeName[]).map((name) => {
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

  async function save(theme: ThemeName) {
    const { error } = await supabase.auth.updateUser({ data: { theme } });
    toast(error ? friendlyError(error) : 'Theme saved');
  }

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Card>
        <Text style={s.h2}>Theme</Text>
        <ThemePicker value={themeFor(session?.user.user_metadata)} onChange={save} />
      </Card>
    </ScrollView>
  );
}
