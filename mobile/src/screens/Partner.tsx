import React, { useState } from 'react';
import { ScrollView, Share, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useToast } from '../components/snackbar';
import { ConfirmSheet } from '../components/sheet';
import { Avatar, Button, Card, ErrorText, SectionTitle, TextField, personColor, s } from '../components/ui';
import { INVITE_URL } from '../config';
import { friendlyError } from '../lib/data';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C } from '../theme';

const WARNING = 'Dating records you already saved will be visible to your partner.';

function useCoupleAction() {
  const { refresh } = useApp();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(action: () => PromiseLike<{ error: { message: string } | null }>, success: string) {
    setBusy(true); setError('');
    const { error: e } = await action();
    if (e) setError(friendlyError(e)); else { await refresh(); toast(success); }
    setBusy(false);
  }
  return { busy, error, run };
}

/** Dibuka dari link undangan. */
export function InviteScreen({ code, onClose }: { code: string; onClose: () => void }) {
  const { busy, error, run } = useCoupleAction();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center' }}>
      <ScrollView contentContainerStyle={s.screen}>
        <Card>
          <Text style={s.h1}>An invite from your partner</Text>
          <Text style={s.body}>Join with Couple Code {code}? Continue only if this code came from your partner.</Text>
          <Text style={[s.body, { color: C.danger }]}>{WARNING}</Text>
          <ErrorText>{error}</ErrorText>
          <Button title="Join" busy={busy} onPress={() => run(() => supabase.rpc('join_couple', { p_code: code }), 'Connected')} />
          <Button kind="text" title="Cancel" onPress={onClose} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Pasangan sudah terhubung: nama panggilan dan putus hubungan. */
function Connected({ partner }: { partner: { user_id: string; name: string } }) {
  const { session, members } = useApp();
  const all = (session?.user.user_metadata?.partner_nicknames as Record<string, string> | undefined) ?? {};
  const saved = all[partner.user_id] ?? '';
  const [nickname, setNickname] = useState(saved);
  const [leaving, setLeaving] = useState(false);
  const { busy, error, run } = useCoupleAction();
  const toast = useToast();

  async function rename() {
    const { error: e } = await supabase.auth.updateUser({ data: { partner_nicknames: { ...all, [partner.user_id]: nickname.trim() } } });
    toast(e ? friendlyError(e) : 'Nickname saved');
  }
  async function disconnect() {
    await run(() => supabase.rpc('leave_couple'), 'Disconnected');
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Card style={{ alignItems: 'center' }}>
        <Avatar name={partner.name} size={72} colors={personColor(members, partner.user_id)} />
        <Text style={s.h1}>{partner.name}</Text>
        <Text style={[s.muted, { textAlign: 'center' }]}>Connected. Dating expenses, plans, and the wallet are shared.</Text>
      </Card>
      <Card>
        <SectionTitle icon="create-outline" title="Partner nickname" />
        <TextField value={nickname} onChangeText={setNickname} maxLength={40} placeholder="e.g. Sayang" />
        <Text style={s.muted}>Only you see this name.</Text>
        <Button kind="secondary" title="Save nickname" onPress={rename} disabled={nickname.trim() === saved} />
      </Card>
      <ErrorText>{error}</ErrorText>
      <Button kind="danger" icon="unlink-outline" title="Disconnect" busy={busy} onPress={() => setLeaving(true)} />
      <ConfirmSheet visible={leaving} onClose={() => setLeaving(false)} title={`Disconnect from ${partner.name}?`} danger confirm="Disconnect"
        message={`You will no longer see shared expenses, plans, and the wallet. To reconnect, ask ${partner.name} for their new Couple Code.`}
        onConfirm={disconnect} />
    </ScrollView>
  );
}

export function PartnerScreen() {
  const { userId, coupleId, coupleCode, members, refresh } = useApp();
  const partner = members.find((m) => m.user_id !== userId);
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run } = useCoupleAction();
  const toast = useToast();

  if (partner) return <Connected partner={partner} />;

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      {coupleId ? (
        <Card>
          <Text style={s.muted}>Send this code to your partner</Text>
          <Text selectable numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 36, fontWeight: '800', color: C.primary, letterSpacing: 4, textAlign: 'center' }}>{coupleCode}</Text>
          <Button title="Share code" icon="share-social-outline" onPress={() => Share.share({ message: `Join me on Dating Budget!\n${INVITE_URL}?code=${coupleCode}\nOr enter Couple Code: ${coupleCode}` })} />
          <Button kind="secondary" title="Check connection" busy={checking} onPress={async () => { setChecking(true); await refresh(); setChecking(false); toast('Checked'); }} />
        </Card>
      ) : (
        <Card>
          <Text style={s.body}>Create a code and send it to your partner, or enter the code they sent you.</Text>
          <Button title="Create Couple Code" busy={busy} onPress={() => run(() => supabase.rpc('create_couple'), 'Code created')} />
        </Card>
      )}
      <Card>
        <TextField label="Enter your partner's code" placeholder="e.g. ABCD2345" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={8} error={error} />
        <Button kind="secondary" title="Join" busy={busy} disabled={code.trim().length !== 8} onPress={() => setConfirming(true)} />
      </Card>
      <ConfirmSheet visible={confirming} onClose={() => setConfirming(false)} title="Join this partner?" confirm="Join" message={WARNING}
        onConfirm={() => run(() => supabase.rpc('join_couple', { p_code: code }), 'Connected')} />
    </ScrollView>
  );
}
