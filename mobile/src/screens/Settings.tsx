import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Linking, ScrollView, Switch, Text, View } from 'react-native';
import { Button, Card, ErrorText, Field, s } from '../components/ui';
import { WHATSAPP_BOT_NUMBER } from '../config';
import { dateLabel, friendlyError, timeLabel } from '../lib/data';
import { formatRupiah, parseAmount } from '../lib/money';
import { scheduleDateReminders } from '../lib/notify';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C } from '../theme';

const PREFS = {
  date_reminder: 'Pengingat jadwal dating', budget_day: 'Budget di hari dating', budget_80: 'Budget terpakai 80%',
  over_budget: 'Overbudget', low_wallet: 'Saldo wallet hampir habis', contribution_reminder: 'Pengingat kontribusi bulanan',
  monthly_summary: 'Ringkasan bulanan',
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
      <Text style={s.h2}>Notifikasi</Text>
      {Object.entries(PREFS).map(([key, label]) => (
        <View key={key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: C.text, flex: 1 }}>{label}</Text>
          <Switch value={!!prefs[key]} onValueChange={(v) => { save({ [key]: v }); }} trackColor={{ true: C.pink }} />
        </View>
      ))}
      <Field label={`Batas saldo "hampir habis" (sekarang ${formatRupiah(Number(prefs.low_wallet_threshold))})`} value={limit} onChangeText={setLimit} placeholder="100rb" />
      <Button kind="ghost" title="Simpan batas" onPress={() => {
        const n = parseAmount(limit);
        if (!n) return setError('Nominal belum jelas.');
        setError(''); setLimit(''); save({ low_wallet_threshold: n });
      }} />
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

export function WhatsAppSettings() {
  const [phone, setPhone] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    supabase.from('whatsapp_links').select('phone').maybeSingle().then(({ data }) => {
      setPhone(data?.phone ?? null);
      if (data) setCode('');
    });
  }, []);
  useFocusEffect(load);

  async function createCode() {
    const { data, error: e } = await supabase.rpc('create_whatsapp_link_code');
    if (e) setError(friendlyError(e)); else { setError(''); setCode(data as string); }
  }
  const message = `HUBUNGKAN ${code}`;

  return (
    <Card>
      <Text style={s.h2}>Catat lewat WhatsApp</Text>
      {phone ? (
        <>
          <Text style={{ color: C.text }}>Terhubung dengan +{phone}</Text>
          <Button kind="danger" title="Putuskan nomor" onPress={async () => {
            const { error: e } = await supabase.from('whatsapp_links').delete().eq('phone', phone);
            if (e) setError(friendlyError(e)); else load();
          }} />
        </>
      ) : code ? (
        <>
          <Text style={s.muted}>Kirim pesan ini ke nomor bot dari WhatsApp kamu (berlaku 10 menit):</Text>
          <Text selectable style={[s.h1, { color: C.pink }]}>{message}</Text>
          {!!WHATSAPP_BOT_NUMBER && <Button title="Buka WhatsApp" onPress={() => Linking.openURL(`https://wa.me/${WHATSAPP_BOT_NUMBER}?text=${encodeURIComponent(message)}`)} />}
          <Button kind="ghost" title="Cek status" onPress={load} />
        </>
      ) : (
        <Button title="Hubungkan nomor WhatsApp" onPress={createCode} />
      )}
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
      {!items.length && !error && <Text style={s.muted}>Belum ada notifikasi.</Text>}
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
