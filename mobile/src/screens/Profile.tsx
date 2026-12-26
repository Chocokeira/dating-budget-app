import React, { useState } from 'react';
import { ScrollView, Share, Text } from 'react-native';
import { Button, Card, ErrorText, Field, s } from '../components/ui';
import { supabase } from '../lib/supabase';
import { friendlyError } from '../lib/data';
import { useApp } from '../session';
import { C } from '../theme';

export function ProfileScreen() {
  const { session, userId, coupleId, coupleCode, members, refresh } = useApp();
  const me = members.find((m) => m.user_id === userId);
  const partner = members.find((m) => m.user_id !== userId);
  const [name, setName] = useState(me?.name ?? '');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true); setError('');
    const { error: e } = await action();
    if (e) setError(friendlyError(e)); else await refresh();
    setBusy(false);
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Card>
        <Text style={s.muted}>{session?.user.email}</Text>
        <Field label="Nama panggilan" value={name} onChangeText={setName} maxLength={60} />
        <Button kind="ghost" title="Simpan nama" onPress={() => name.trim() && run(() => supabase.from('profiles').update({ display_name: name.trim() }).eq('id', userId))} />
      </Card>
      <ErrorText>{error}</ErrorText>
      {coupleId ? (
        <Card>
          <Text style={s.h2}>Pasangan</Text>
          {partner ? <Text style={{ color: C.text }}>Terhubung dengan {partner.name} 💞</Text> : (
            <>
              <Text style={s.muted}>Kirim kode ini ke pasanganmu:</Text>
              <Text selectable style={{ fontSize: 32, fontWeight: '800', color: C.pink, letterSpacing: 4 }}>{coupleCode}</Text>
              <Button title="Bagikan kode" onPress={() => Share.share({ message: `Ayo gabung di Dating Budget! Couple Code: ${coupleCode}` })} />
              <Button kind="ghost" title="Cek sudah terhubung" onPress={refresh} />
            </>
          )}
        </Card>
      ) : (
        <Card>
          <Text style={s.h2}>Hubungkan pasangan</Text>
          <Button title="Buat Couple Code" busy={busy} onPress={() => run(() => supabase.rpc('create_couple'))} />
          <Field label="Atau masukkan kode pasangan" value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={8} />
          <Button kind="ghost" title="Gabung" onPress={() => run(() => supabase.rpc('join_couple', { p_code: code }))} />
        </Card>
      )}
      <Button kind="danger" title="Keluar" onPress={() => supabase.auth.signOut()} />
    </ScrollView>
  );
}
