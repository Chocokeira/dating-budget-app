import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandHeader } from '../components/brand';
import { useToast } from '../components/snackbar';
import { Button, Card, ErrorText, IconButton, TextField, s } from '../components/ui';
import { friendlyError } from '../lib/data';
import { supabase } from '../lib/supabase';
import { C } from '../theme';

/** Muncul setelah link reset di email dibuka. */
export function NewPasswordScreen({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    setBusy(true); setError('');
    const { error: e } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    toast('Password updated');
    onDone();
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[s.screen, { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
          <BrandHeader subtitle="New password" />
          <Card style={{ gap: 12 }}>
            <TextField label="New password" value={password} onChangeText={setPassword} secureTextEntry={!visible} autoCapitalize="none"
              autoComplete="new-password" returnKeyType="go" onSubmitEditing={save}
              right={<IconButton icon={visible ? 'eye-off-outline' : 'eye-outline'} label={visible ? 'Hide password' : 'Show password'} onPress={() => setVisible(!visible)} />} />
            <ErrorText>{error}</ErrorText>
            <Button title="Save password" onPress={save} busy={busy} />
            <Button kind="text" title="Cancel" onPress={async () => { await supabase.auth.signOut(); onDone(); }} />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
