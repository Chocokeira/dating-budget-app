import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text } from 'react-native';
import { useHeaderHeight } from '@react-navigation/elements';
import { useToast } from '../components/snackbar';
import { Button, Card, ErrorText, SectionTitle, TextField, s } from '../components/ui';
import { friendlyError, type Gender } from '../lib/data';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { GenderPicker, saveGender } from './Gender';

function Nickname() {
  const { userId, members, refresh } = useApp();
  const toast = useToast();
  const me = members.find((m) => m.user_id === userId);
  const [name, setName] = useState(me?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    if (!name.trim()) return setError('Enter a nickname.');
    setBusy(true); setError('');
    const { error: e } = await supabase.from('profiles').update({ display_name: name.trim() }).eq('id', userId);
    if (e) setError(friendlyError(e)); else { await refresh(); toast('Name saved'); }
    setBusy(false);
  }
  async function pick(gender: Gender) {
    const failed = await saveGender(userId, gender);
    if (failed) return toast(failed);
    await refresh(); toast('Saved');
  }

  return (
    <Card>
      <SectionTitle icon="person-outline" title="Profile" />
      <TextField label="Nickname" value={name} onChangeText={setName} maxLength={60} error={error} onClear={() => setName('')} returnKeyType="done" onSubmitEditing={save} />
      <Button title="Save name" onPress={save} busy={busy} disabled={!name.trim() || name.trim() === me?.name} />
      <Text style={s.label}>Gender</Text>
      <GenderPicker value={me?.gender ?? null} onChange={pick} />
    </Card>
  );
}

function ChangePassword() {
  const { session } = useApp();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    if (next.length < 8) return setError('New password must be at least 8 characters.');
    setBusy(true); setError('');
    // Password lama diperiksa dengan cara masuk ulang.
    const check = await supabase.auth.signInWithPassword({ email: session!.user.email!, password: current });
    if (check.error) {
      setBusy(false);
      return setError(check.error.message.includes('Invalid login') ? 'Current password is wrong.' : friendlyError(check.error));
    }
    const { error: e } = await supabase.auth.updateUser({ password: next });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    setCurrent(''); setNext('');
    toast('Password changed');
  }

  return (
    <Card>
      <SectionTitle icon="lock-closed-outline" title="Change password" />
      <TextField label="Current password" icon="lock-closed-outline" value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" />
      <TextField label="New password" icon="key-outline" value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" />
      <ErrorText>{error}</ErrorText>
      <Button title="Change password" onPress={save} busy={busy} disabled={!current || !next} />
    </Card>
  );
}

function ChangeEmail() {
  const { session } = useApp();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = session?.user.new_email;

  // Status diambil ulang saat halaman dibuka (konfirmasi bisa dilakukan di luar aplikasi).
  useEffect(() => { supabase.auth.refreshSession().catch(() => {}); }, []);

  async function save() {
    const address = email.trim().toLowerCase();
    if (!address.includes('@')) return setError('That email is not valid.');
    if (address === session?.user.email?.toLowerCase()) return setError('That is already your email.');
    setBusy(true); setError('');
    const { error: e } = await supabase.auth.updateUser({ email: address }, { emailRedirectTo: 'datingbudget://email' });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    setEmail('');
  }

  return (
    <Card>
      <SectionTitle icon="mail-outline" title="Change email" />
      <Text style={s.muted}>Current: {session?.user.email}</Text>
      {!!pending && <Text style={s.body}>Waiting for confirmation: {pending}. Open the link in both your old and new inbox.</Text>}
      <TextField label="New email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" placeholder="e.g. name@gmail.com" />
      <ErrorText>{error}</ErrorText>
      <Button title="Send confirmation" onPress={save} busy={busy} disabled={!email.trim()} />
    </Card>
  );
}

export function AccountScreen() {
  const headerHeight = useHeaderHeight();
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
        <Nickname />
        <ChangePassword />
        <ChangeEmail />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
