import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { Button, Card, ErrorText, Field, s } from '../components/ui';
import { dateLabel, friendlyError, timeLabel } from '../lib/data';
import { formatRupiah, parseAmount } from '../lib/money';
import { scheduleDateReminders } from '../lib/notify';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C } from '../theme';

const PREFS = {
  date_reminder: 'Date reminders', budget_day: 'Budget on date day', budget_80: '80% of budget used',
  over_budget: 'Overbudget', low_wallet: 'Low wallet balance', contribution_reminder: 'Monthly contribution reminder',
  monthly_summary: 'Monthly summary',
} as const;

export function NotificationSettings() {
  const { userId } = useApp();
  const [prefs, setPrefs] = useState<Record<string, boolean | number> | null>(null);
  const [limit, setLimit] = useState('');
  const [error, setError] = useState('');

  useFocusEffect(useCallback(() => {
    supabase.from('notification_prefs').select('*').single().then(({ data, error: e }) => {
      if (e) setError(friendlyError(e)); else setPrefs(data);
    });
  }, []));

  async function save(patch: Record<string, boolean | number>) {
    const { error: e } = await supabase.from('notification_prefs').update(patch).eq('user_id', userId);
    if (e) return setError(friendlyError(e));
    setPrefs({ ...prefs!, ...patch });
    scheduleDateReminders().catch(() => {});
  }

  if (!prefs) return <ErrorText>{error}</ErrorText>;
  return (
    <Card>
      <Text style={s.h2}>Notifications</Text>
      {Object.entries(PREFS).map(([key, label]) => (
        <View key={key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: C.text, flex: 1 }}>{label}</Text>
          <Switch value={!!prefs[key]} onValueChange={(v) => { save({ [key]: v }); }} trackColor={{ true: C.pink }} />
        </View>
      ))}
      <Field label={`Low balance limit (now ${formatRupiah(Number(prefs.low_wallet_threshold))})`} value={limit} onChangeText={setLimit} placeholder="100k" />
      <Button kind="ghost" title="Save limit" onPress={() => {
        const n = parseAmount(limit);
        if (!n) return setError('Amount is unclear.');
        setError(''); setLimit(''); save({ low_wallet_threshold: n });
      }} />
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

export function NotificationList() {
  const { version } = useApp();
  const [items, setItems] = useState<{ id: string; title: string; body: string; created_at: string }[]>([]);
  const [error, setError] = useState('');
  useFocusEffect(useCallback(() => {
    supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50).then(({ data, error: e }) => {
      setError(e ? friendlyError(e) : ''); setItems(data ?? []);
    });
  }, [version]));
  return (
    <ScrollView contentContainerStyle={s.screen}>
      <ErrorText>{error}</ErrorText>
      {!items.length && !error && <Text style={s.muted}>No notifications yet.</Text>}
      {items.map((n) => (
        <Card key={n.id}>
          <Text style={s.h2}>{n.title}</Text>
          <Text style={{ color: C.text }}>{n.body}</Text>
          <Text style={s.muted}>{dateLabel(new Date(n.created_at))} {timeLabel(new Date(n.created_at))}</Text>
        </Card>
      ))}
    </ScrollView>
  );
}
