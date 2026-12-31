import React, { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, Share, Text } from 'react-native';
import { Button, Card, ErrorText, Field, s } from '../components/ui';
import { supabase } from '../lib/supabase';
import { friendlyError } from '../lib/data';
import { useApp } from '../session';
import { INVITE_URL } from '../config';
import { clearNotifications } from '../lib/notify';
import { AppearanceSettings } from './Appearance';
import { NotificationSettings } from './Settings';
import { C } from '../theme';

export function ProfileScreen({ inviteCode, onClose }: { inviteCode?: string; onClose?: () => void } = {}) {
  const { session, userId, coupleId, coupleCode, members, refresh } = useApp();
  const me = members.find((m) => m.user_id === userId);
  const partner = members.find((m) => m.user_id !== userId);
  const [name, setName] = useState(me?.name ?? '');
  const [code, setCode] = useState(inviteCode ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true); setError('');
    const { error: e } = await action();
    if (e) setError(friendlyError(e)); else await refresh();
    setBusy(false);
  }

  // Tetap tersedia selama belum punya pasangan, walaupun sudah membuat kode sendiri.
  const joinForm = (
    <>
      <Field label="Enter your partner's code" value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={8} />
      <Button kind="ghost" title="Join" busy={busy} onPress={() => run(() => supabase.rpc('join_couple', { p_code: code }))} />
    </>
  );

  // Dibuka dari link undangan: tampilkan hanya konfirmasi gabung.
  if (onClose) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center' }}>
        <ScrollView contentContainerStyle={s.screen}>
          <Card>
            <Text style={s.h2}>An invite from your partner 💌</Text>
            <Text style={{ color: C.text }}>Join with Couple Code {code}? Continue only if this code came from your partner.</Text>
            <ErrorText>{error}</ErrorText>
            <Button title="Join" busy={busy} onPress={() => run(() => supabase.rpc('join_couple', { p_code: code }))} />
            <Button kind="ghost" title="Cancel" onPress={onClose} />
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Card>
        <Text style={s.muted}>{session?.user.email}</Text>
        <Field label="Nickname" value={name} onChangeText={setName} maxLength={60} />
        <Button kind="ghost" title="Save name" onPress={() => name.trim() && run(() => supabase.from('profiles').update({ display_name: name.trim() }).eq('id', userId))} />
      </Card>
      <ErrorText>{error}</ErrorText>
      {coupleId ? (
        <Card>
          <Text style={s.h2}>Partner</Text>
          {partner ? <Text style={{ color: C.text }}>Connected with {partner.name} 💞</Text> : (
            <>
              <Text style={s.muted}>Send this code to your partner:</Text>
              <Text selectable style={{ fontSize: 32, fontWeight: '800', color: C.pink, letterSpacing: 4 }}>{coupleCode}</Text>
              <Button title="Share code" onPress={() => Share.share({ message: `Join me on Dating Budget!\n${INVITE_URL}?code=${coupleCode}\nOr enter Couple Code: ${coupleCode}` })} />
              <Button kind="ghost" title="Check connection" onPress={refresh} />
              {joinForm}
            </>
          )}
        </Card>
      ) : (
        <Card>
          <Text style={s.h2}>Connect partner</Text>
          <Button title="Create Couple Code" busy={busy} onPress={() => run(() => supabase.rpc('create_couple'))} />
          {joinForm}
        </Card>
      )}
      <AppearanceSettings />
      <NotificationSettings />
      <Button kind="danger" title="Sign out" onPress={async () => {
        await clearNotifications().catch(() => {});
        await supabase.auth.signOut();
      }} />
    </ScrollView>
  );
}
