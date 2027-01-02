import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { ConfirmSheet } from '../components/sheet';
import { Avatar, Button, Card, Hero, ListRow, personColor, s } from '../components/ui';
import { clearNotifications } from '../lib/notify';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C, THEME_LABELS, themeFor } from '../theme';
import Ionicons from '@expo/vector-icons/Ionicons';

export function ProfileScreen() {
  const nav = useNavigation<any>();
  const { session, userId, coupleId, members } = useApp();
  const me = members.find((m) => m.user_id === userId);
  const partner = members.find((m) => m.user_id !== userId);
  const [leaving, setLeaving] = useState(false);
  const chevron = <Ionicons name="chevron-forward" size={18} color={C.muted} />;

  return (
    <ScrollView contentContainerStyle={[s.screen, { flexGrow: 1 }]}>
      <Hero style={{ alignItems: 'center' }}>
        <Avatar name={me?.name ?? '?'} size={72} colors={coupleId ? personColor(members, userId) : undefined} />
        <Text style={[s.h1, s.onHero]}>{me?.name}</Text>
        <Text style={[s.muted, s.onHero]}>{session?.user.email}</Text>
      </Hero>
      <Card style={{ gap: 0 }}>
        <ListRow icon="person-outline" title="Account" subtitle="Name, gender, email, password" right={chevron} onPress={() => nav.navigate('Account')} />
        <ListRow icon="people-outline" title="Partner" subtitle={partner ? `Connected with ${partner.name}` : coupleId ? 'Waiting for your partner' : 'Not connected'} right={chevron} onPress={() => nav.navigate('Partner')} />
        <ListRow icon="flag-outline" title="Targets" subtitle="Limits and savings goal" right={chevron} onPress={() => nav.navigate('Goals')} />
        <ListRow icon="color-palette-outline" title="Appearance" subtitle={THEME_LABELS[themeFor(session?.user.user_metadata)]} right={chevron} onPress={() => nav.navigate('Appearance')} />
        <ListRow icon="notifications-outline" title="Notifications" subtitle="Reminders and budget alerts" right={chevron} onPress={() => nav.navigate('NotificationSettings')} />
      </Card>
      {/* Sign out dipisah di bagian paling bawah supaya tidak tertekan tidak sengaja. */}
      <View style={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: 24 }}>
        <Button kind="dangerSolid" icon="log-out-outline" title="Sign out" onPress={() => setLeaving(true)} />
      </View>
      <ConfirmSheet visible={leaving} onClose={() => setLeaving(false)} title="Sign out?" danger confirm="Sign out"
        onConfirm={async () => { await clearNotifications().catch(() => {}); await supabase.auth.signOut(); }} />
    </ScrollView>
  );
}
