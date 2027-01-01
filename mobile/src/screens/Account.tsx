import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { useToast } from '../components/snackbar';
import { Button, TextField, s } from '../components/ui';
import { friendlyError } from '../lib/data';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';

export function AccountScreen() {
  const { userId, members, refresh } = useApp();
  const toast = useToast();
  const current = members.find((m) => m.user_id === userId)?.name ?? '';
  const [name, setName] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    if (!name.trim()) return setError('Enter a nickname.');
    setBusy(true); setError('');
    const { error: e } = await supabase.from('profiles').update({ display_name: name.trim() }).eq('id', userId);
    if (e) setError(friendlyError(e)); else { await refresh(); toast('Name saved'); }
    setBusy(false);
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <TextField label="Nickname" value={name} onChangeText={setName} maxLength={60} error={error} onClear={() => setName('')} returnKeyType="done" onSubmitEditing={save} />
      <Button title="Save" onPress={save} busy={busy} disabled={!name.trim() || name.trim() === current} />
    </ScrollView>
  );
}
