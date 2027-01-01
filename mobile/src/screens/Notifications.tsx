import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { RefreshControl, ScrollView } from 'react-native';
import { Card, EmptyState, ErrorState, ListRow, Skeleton, s } from '../components/ui';
import { dateLabel, timeLabel, type IconName } from '../lib/data';
import { supabase } from '../lib/supabase';
import { unwrap, useQuery } from '../lib/useQuery';
import { useApp } from '../session';
import { C } from '../theme';

type Item = { id: string; kind: string; title: string; body: string; created_at: string };

const KINDS: Record<string, { icon: IconName; tab: 'Home' | 'Wallet' | 'Reports' }> = {
  date_reminder: { icon: 'calendar-outline', tab: 'Home' },
  budget_day: { icon: 'heart-outline', tab: 'Home' },
  budget_80: { icon: 'alert-circle-outline', tab: 'Home' },
  over_budget: { icon: 'warning-outline', tab: 'Home' },
  low_wallet: { icon: 'wallet-outline', tab: 'Wallet' },
  contribution_reminder: { icon: 'cash-outline', tab: 'Wallet' },
  monthly_summary: { icon: 'pie-chart-outline', tab: 'Reports' },
};

export function NotificationsScreen() {
  const nav = useNavigation<any>();
  const { userId } = useApp();
  const q = useQuery('notifications', async () => {
    const items = unwrap(await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50)) as Item[];
    // Tandai sudah dibaca sampai notifikasi terbaru (memakai waktu server).
    if (items[0]) await AsyncStorage.setItem(`notifSeen:${userId}`, items[0].created_at);
    return items;
  });

  return (
    <ScrollView contentContainerStyle={s.screen} refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.pull} colors={[C.primary]} />}>
      <ErrorState message={q.error} onRetry={q.reload} />
      {!q.data ? (!q.error && <Skeleton rows={4} height={72} />)
        : !q.data.length ? <EmptyState icon="notifications-outline" text="No notifications yet." />
        : q.data.map((n) => {
          const kind = KINDS[n.kind] ?? { icon: 'notifications-outline' as IconName, tab: 'Home' as const };
          return (
            <Card key={n.id} style={{ paddingVertical: 4 }}>
              <ListRow icon={kind.icon} title={n.title} subtitle={`${n.body}\n${dateLabel(new Date(n.created_at))} ${timeLabel(new Date(n.created_at))}`}
                onPress={() => nav.popTo('Tabs', { screen: kind.tab })} />
            </Card>
          );
        })}
    </ScrollView>
  );
}
