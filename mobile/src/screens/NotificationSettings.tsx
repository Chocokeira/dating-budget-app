import React, { useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { AmountSheet } from '../components/amount';
import { PickerRow } from '../components/sheet';
import { useToast } from '../components/snackbar';
import { Card, ErrorState, Skeleton, s } from '../components/ui';
import { friendlyError } from '../lib/data';
import { formatRupiah } from '../lib/money';
import { scheduleDateReminders } from '../lib/notify';
import { supabase } from '../lib/supabase';
import { unwrap, useQuery } from '../lib/useQuery';
import { useApp } from '../session';
import { C } from '../theme';

const PREFS = [
  ['date_reminder', 'Date reminders', 'The day before a planned date.'],
  ['budget_day', 'Budget on date day', 'The budget on the morning of a date.'],
  ['budget_80', '80% of budget used', 'When a date plan is almost used up.'],
  ['over_budget', 'Over budget', 'When a date plan goes over.'],
  ['low_wallet', 'Low wallet balance', 'When the Dating Wallet runs low.'],
  ['contribution_reminder', 'Contribution reminder', 'Early each month, if your target is not met.'],
  ['monthly_summary', 'Monthly summary', "A recap of last month's spending."],
] as const;

export function NotificationSettingsScreen() {
  const { userId } = useApp();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [override, setOverride] = useState<Record<string, boolean | number>>({});
  const q = useQuery('prefs', async () => unwrap(await supabase.from('notification_prefs').select('*').single()) as Record<string, boolean | number>);
  const prefs = q.data && { ...q.data, ...override };

  async function save(patch: Record<string, boolean | number>) {
    setOverride((o) => ({ ...o, ...patch }));
    const { error } = await supabase.from('notification_prefs').update(patch).eq('user_id', userId);
    if (error) {
      setOverride((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !(k in patch))));
      return friendlyError(error);
    }
    toast('Saved');
    scheduleDateReminders().catch(() => {});
  }

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <ErrorState message={q.error} onRetry={q.reload} />
      {!prefs ? (!q.error && <Skeleton rows={6} />) : (
        <>
          <Card>
            {PREFS.map(([key, label, hint]) => (
              <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.body}>{label}</Text>
                  <Text style={s.muted}>{hint}</Text>
                </View>
                <Switch accessibilityLabel={label} value={!!prefs[key]} thumbColor={prefs[key] ? C.primary : C.muted}
                  trackColor={{ true: C.primarySoft, false: C.surface }}
                  onValueChange={async (v) => { const failed = await save({ [key]: v }); if (failed) toast(failed); }} />
              </View>
            ))}
          </Card>
          <Card>
            <PickerRow label="Low balance limit" value={formatRupiah(Number(prefs.low_wallet_threshold))} onPress={() => setEditing(true)} />
          </Card>
          <AmountSheet visible={editing} onClose={() => setEditing(false)} title="Low balance limit" initial={Number(prefs.low_wallet_threshold)}
            onSave={(n) => save({ low_wallet_threshold: n })} />
        </>
      )}
    </ScrollView>
  );
}
