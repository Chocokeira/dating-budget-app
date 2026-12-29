import React, { useState } from 'react';
import { Text } from 'react-native';
import { Card, Chips, ErrorText, s } from '../components/ui';
import { friendlyError } from '../lib/data';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { themeFor, type ThemeName } from '../theme';

/** Disimpan di akun, sehingga ikut saat login di HP lain. */
export function AppearanceSettings() {
  const { session } = useApp();
  const meta = session?.user.user_metadata;
  const [error, setError] = useState('');

  async function save(data: { theme?: ThemeName | null; gender?: string }) {
    const { error: e } = await supabase.auth.updateUser({ data });
    setError(e ? friendlyError(e) : '');
  }

  return (
    <Card>
      <Text style={s.h2}>Appearance</Text>
      <Text style={s.label}>Theme</Text>
      <Chips<ThemeName> value={themeFor(meta)} onChange={(theme) => save({ theme })} options={[
        { value: 'pink', label: 'Pink' }, { value: 'blue', label: 'Blue' }, { value: 'light', label: 'Light' },
        { value: 'dark', label: 'Dark' }, { value: 'grey', label: 'Grey' },
      ]} />
      <Text style={s.label}>Default for</Text>
      <Chips value={String(meta?.gender ?? '')} onChange={(gender) => save({ gender, theme: null })}
        options={[{ value: 'female', label: 'Female (pink)' }, { value: 'male', label: 'Male (blue)' }]} />
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
