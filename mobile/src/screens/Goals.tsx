import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { AmountSheet } from '../components/amount';
import { useToast } from '../components/snackbar';
import { Button, Card, EmptyState, IconCircle, PressableScale, s } from '../components/ui';
import { friendlyError, type IconName } from '../lib/data';
import { formatRupiah } from '../lib/money';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C } from '../theme';
import { useNavigation } from '@react-navigation/native';

type Key = 'personal' | 'dating' | 'savings';

export function GoalsScreen() {
  const nav = useNavigation<any>();
  const { session, coupleId, goals, refresh } = useApp();
  const toast = useToast();
  const [editing, setEditing] = useState<Key | null>(null);
  const [last, setLast] = useState<Key>('personal');
  const values: Record<Key, number> = { personal: Number(session?.user.user_metadata?.personal_limit ?? 0), dating: goals.datingLimit, savings: goals.savings };
  const cards: { key: Key; title: string; hint: string; icon: IconName }[] = [
    { key: 'personal', title: 'My monthly limit', hint: 'Your personal spending', icon: 'person-outline' },
    ...(coupleId ? [
      { key: 'dating' as const, title: 'Dating monthly limit', hint: 'Shared date spending', icon: 'heart-outline' as const },
      { key: 'savings' as const, title: 'Savings goal', hint: 'Dating Wallet balance to reach', icon: 'trophy-outline' as const },
    ] : []),
  ];

  async function save(key: Key, amount: number) {
    const { error } = key === 'personal'
      ? await supabase.auth.updateUser({ data: { personal_limit: amount } })
      : await supabase.rpc('set_couple_goals', { p_savings: key === 'savings' ? amount : goals.savings, p_limit: key === 'dating' ? amount : goals.datingLimit });
    if (error) return friendlyError(error);
    await refresh();
    toast(amount ? 'Target saved' : 'Target turned off');
  }
  const open = (key: Key) => { setLast(key); setEditing(key); };

  return (
    <ScrollView contentContainerStyle={s.screen}>
      {cards.map((c) => (
        <PressableScale key={c.key} onPress={() => open(c.key)} accessibilityLabel={`${c.title}, edit`}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconCircle icon={c.icon} color={C.accent} />
            <View style={{ flex: 1 }}>
              <Text style={s.body}>{c.title}</Text>
              <Text style={s.muted}>{c.hint}</Text>
              <Text style={[s.h1, s.number, !values[c.key] && { color: C.muted }]}>{values[c.key] ? formatRupiah(values[c.key]) : 'Off'}</Text>
            </View>
            <Ionicons name="create-outline" size={20} color={C.muted} />
          </Card>
        </PressableScale>
      ))}
      {!coupleId && <EmptyState icon="people-outline" text="Connect a partner to set shared targets." action="Connect partner" onAction={() => nav.navigate('Partner')} />}
      <AmountSheet visible={editing !== null} onClose={() => setEditing(null)} title={cards.find((c) => c.key === last)?.title ?? ''}
        initial={values[last]} allowZero onSave={(n) => save(last, n)}
        extra={values[last] ? <Button kind="text" title="Turn off" onPress={async () => { const failed = await save(last, 0); if (failed) toast(failed); else setEditing(null); }} /> : undefined} />
    </ScrollView>
  );
}
