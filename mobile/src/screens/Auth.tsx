import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chips, ErrorText, Field, s } from '../components/ui';
import { supabase } from '../lib/supabase';
import { friendlyError } from '../lib/data';
import { C } from '../theme';
import { CoupleArt, FadeIn } from '../components/art';

const SLIDES = [
  ['💑', 'Plan dates together', 'One virtual budget wallet for the two of you.'],
  ['🧾', 'Track without the hassle', 'Personal spending stays private; date spending is shared.'],
  ['📊', 'See where the money goes', 'Monthly summaries that are easy to read.'],
];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [emoji, title, body] = SLIDES[i];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, padding: 24, justifyContent: 'center', gap: 20 }}>
      <FadeIn key={i}>{i === 0 ? <CoupleArt size={260} /> : <Text style={{ fontSize: 96, textAlign: 'center' }}>{emoji}</Text>}</FadeIn>
      <Text style={[s.h1, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[s.muted, { textAlign: 'center' }]}>{body}</Text>
      <Button title={i === SLIDES.length - 1 ? 'Get started' : 'Next'} onPress={() => (i === SLIDES.length - 1 ? onDone() : setI(i + 1))} />
    </SafeAreaView>
  );
}

export function AuthScreen() {
  const [register, setRegister] = useState(false);
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'female' | 'male' | ''>('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function submit() {
    setError(''); setInfo('');
    if (register && !name.trim()) return setError('Enter a nickname first.');
    if (register && !gender) return setError('Choose female or male to set your starting theme.');
    if (!email.includes('@')) return setError('That email is not valid.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    setBusy(true);
    const res = register
      ? await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim(), gender } } })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (res.error) setError(friendlyError(res.error));
    else if (register && !res.data.session) { setRegister(false); setInfo('Check your email to confirm, then sign in.'); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[s.screen, { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', gap: 4 }}>
            <CoupleArt size={180} />
            <Text style={s.h1}>{register ? 'Create account' : 'Welcome'}</Text>
          </View>
          <Card>
            {register && <Field label="Nickname" value={name} onChangeText={setName} maxLength={60} />}
            {register && <Chips value={gender} onChange={setGender} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }]} />}
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry />
            <ErrorText>{error}</ErrorText>
            {!!info && <Text style={{ color: C.lavender }}>{info}</Text>}
            <Button title={register ? 'Sign up' : 'Sign in'} onPress={submit} busy={busy} />
            <Button kind="ghost" title={register ? 'I already have an account' : 'Create a new account'} onPress={() => { setRegister(!register); setError(''); }} />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
