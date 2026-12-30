import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { Button, ErrorText, Field, s } from '../components/ui';
import { friendlyError } from '../lib/data';
import { parseAmount } from '../lib/money';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';

const read = (v: string) => (v.trim() === '' || v.trim() === '0' ? 0 : parseAmount(v));
const initial = (n: number) => (n ? String(n) : '');

export function GoalsScreen() {
  const nav = useNavigation();
  const { session, coupleId, goals, refresh } = useApp();
  const [personal, setPersonal] = useState(initial(Number(session?.user.user_metadata?.personal_limit ?? 0)));
  const [dating, setDating] = useState(initial(goals.datingLimit));
  const [savings, setSavings] = useState(initial(goals.savings));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    const p = read(personal), d = read(dating), v = read(savings);
    if (p === null || d === null || v === null) return setError('Amount is unclear. Try 500k or 2jt. Leave empty to turn a target off.');
    setBusy(true); setError('');
    let failed = (await supabase.auth.updateUser({ data: { personal_limit: p } })).error as { message: string } | null;
    if (!failed && coupleId) failed = (await supabase.rpc('set_couple_goals', { p_savings: v, p_limit: d })).error;
    if (!failed) await refresh();
    setBusy(false);
    if (failed) setError(friendlyError(failed)); else nav.goBack();
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Field label="My personal spending limit per month" value={personal} onChangeText={setPersonal} placeholder="1.5jt" />
      {coupleId ? (
        <>
          <Field label="Our dating spending limit per month" value={dating} onChangeText={setDating} placeholder="800k" />
          <Field label="Our savings goal (Dating Wallet balance)" value={savings} onChangeText={setSavings} placeholder="5jt" />
        </>
      ) : <Text style={s.muted}>Connect a partner to set shared targets.</Text>}
      <ErrorText>{error}</ErrorText>
      <Button title="Save targets" onPress={save} busy={busy} />
    </ScrollView>
  );
}
