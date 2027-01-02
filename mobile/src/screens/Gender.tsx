import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, ErrorText, PressableScale, s } from '../components/ui';
import { friendlyError, type Gender } from '../lib/data';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C } from '../theme';

export function GenderPicker({ value, onChange }: { value: Gender | null; onChange: (g: Gender) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {([['male', 'Male', C.personB, C.personBSoft], ['female', 'Female', C.personA, C.personASoft]] as const).map(([g, label, color, soft]) => (
        <PressableScale key={g} onPress={() => onChange(g)} accessibilityRole="radio" accessibilityState={{ checked: value === g }} accessibilityLabel={label}
          style={{ flex: 1, height: 72, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 2,
            borderColor: value === g ? color : C.border, backgroundColor: value === g ? soft : C.card }}>
          <Ionicons name={g} size={26} color={color} />
          <Text maxFontSizeMultiplier={1.2} style={{ color: C.text, fontWeight: '700' }}>{label}</Text>
        </PressableScale>
      ))}
    </View>
  );
}

/** Disimpan di profil (terbaca oleh pasangan) dan di data akun (untuk tema bawaan). */
export async function saveGender(userId: string, gender: Gender): Promise<string | null> {
  const { error } = await supabase.from('profiles').update({ gender }).eq('id', userId);
  if (error) return friendlyError(error);
  await supabase.auth.updateUser({ data: { gender } });
  return null;
}

/** Ditanya sekali untuk akun yang belum memilih. */
export function GenderScreen() {
  const { session, userId, refresh } = useApp();
  const [gender, setGender] = useState<Gender | null>((session?.user.user_metadata?.gender as Gender | undefined) ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    setBusy(true); setError('');
    const failed = await saveGender(userId, gender!);
    if (failed) { setError(failed); setBusy(false); return; }
    await refresh();
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={[s.screen, { flexGrow: 1, justifyContent: 'center' }]}>
        <Text style={[s.h1, { textAlign: 'center' }]}>Who are you?</Text>
        <Text style={[s.muted, { textAlign: 'center' }]}>Used for your color, so you two are easy to tell apart.</Text>
        <GenderPicker value={gender} onChange={setGender} />
        <ErrorText>{error}</ErrorText>
        <Button title="Continue" onPress={save} busy={busy} disabled={!gender} />
      </ScrollView>
    </SafeAreaView>
  );
}
