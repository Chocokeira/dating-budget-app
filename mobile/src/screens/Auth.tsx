import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CoupleArt } from '../components/art';
import { Button, Card, ErrorText, Hero, IconButton, IconCircle, TextField, s, type InputRef } from '../components/ui';
import { GenderPicker } from './Gender';
import { friendlyError, type Gender, type IconName } from '../lib/data';
import { supabase } from '../lib/supabase';
import { C, type ThemeName } from '../theme';
import { ThemePicker } from './Appearance';

const SLIDES: [IconName | null, string, string][] = [
  [null, 'Plan dates together', 'One virtual budget wallet for the two of you.'],
  ['receipt-outline', 'Track without the hassle', 'Personal spending stays private; date spending is shared.'],
  ['pie-chart-outline', 'See where the money goes', 'Monthly summaries that are easy to read.'],
];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [page, setPage] = useState(0);
  const { width } = useWindowDimensions();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const last = page === SLIDES.length - 1;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ alignItems: 'flex-end', paddingHorizontal: 8, minHeight: 48 }}>
        {!last && <Button kind="text" title="Skip" onPress={onDone} />}
      </View>
      <ScrollView ref={scroll} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16}
        onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {SLIDES.map(([icon, title, body]) => (
          <View key={title} style={{ width, padding: 24, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
            {icon ? <IconCircle icon={icon} color={C.primary} size={160} /> : <CoupleArt size={260} />}
            <Text style={[s.h1, { textAlign: 'center' }]}>{title}</Text>
            <Text style={[s.body, { color: C.muted, textAlign: 'center' }]}>{body}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={{ padding: 16, gap: 16 }}>
        <View accessibilityLabel={`Page ${page + 1} of ${SLIDES.length}`} style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          {SLIDES.map((_, i) => <View key={i} style={{ width: i === page ? 20 : 8, height: 8, borderRadius: 4, backgroundColor: i === page ? C.primary : C.border }} />)}
        </View>
        <Button title={last ? 'Get started' : 'Next'} onPress={() => (last ? onDone() : scroll.current?.scrollTo({ x: (page + 1) * width, animated: true }))} />
      </View>
    </SafeAreaView>
  );
}

type Errors = { name?: string; email?: string; password?: string; form?: string };

export function AuthScreen() {
  const [register, setRegister] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [name, setName] = useState('');
  const [theme, setTheme] = useState<ThemeName | null>(null); // null = ikut gender
  const [gender, setGender] = useState<Gender | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [info, setInfo] = useState('');
  const emailRef = useRef<InputRef>(null);
  const passwordRef = useRef<InputRef>(null);

  async function sendReset() {
    setInfo('');
    if (!email.includes('@')) return setErrors({ email: 'That email is not valid.' });
    setErrors({}); setBusy(true);
    const address = email.trim().toLowerCase();
    // Dicatat di HP: link reset hanya diterima jika memang diminta dari sini.
    await AsyncStorage.setItem('reset', JSON.stringify({ email: address, at: Date.now() }));
    const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: 'datingbudget://reset' });
    setBusy(false);
    if (error) setErrors({ form: friendlyError(error) });
    else setInfo('Check your email, then open the link on this phone.');
  }

  async function submit() {
    setInfo('');
    const found: Errors = {};
    if (register && !name.trim()) found.name = 'Enter a nickname.';
    if (register && !gender) found.form = 'Choose Male or Female.';
    if (!email.includes('@')) found.email = 'That email is not valid.';
    if (password.length < 8) found.password = 'Password must be at least 8 characters.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    const res = register
      ? await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim(), gender, theme: theme ?? (gender === 'male' ? 'blue' : 'pink') } } })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (res.error) setErrors({ form: friendlyError(res.error) });
    else if (register && !res.data.session) { setRegister(false); setInfo('Check your email to confirm, then sign in.'); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[s.screen, { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
          <Hero style={{ alignItems: 'center' }}>
            <CoupleArt size={150} />
            <Text style={[s.hero, s.onHero, { fontSize: 28 }]}>Dating Budget</Text>
            <Text style={[s.body, s.onHero]}>{forgot ? 'Reset password' : register ? 'Create account' : 'Welcome back'}</Text>
          </Hero>
          <Card style={{ gap: 12 }}>
            {register && <TextField label="Nickname" icon="person-outline" value={name} onChangeText={setName} maxLength={60} error={errors.name}
              autoComplete="given-name" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => emailRef.current?.focus()} />}
            <TextField ref={emailRef} label="Email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
              autoComplete="email" error={errors.email} returnKeyType={forgot ? 'send' : 'next'} submitBehavior="submit" onSubmitEditing={() => (forgot ? sendReset() : passwordRef.current?.focus())} />
            {!forgot && <TextField ref={passwordRef} label="Password" icon="lock-closed-outline" value={password} onChangeText={setPassword} secureTextEntry={!visible} autoCapitalize="none"
              autoComplete={register ? 'new-password' : 'current-password'} error={errors.password} returnKeyType="go" onSubmitEditing={submit}
              right={<IconButton icon={visible ? 'eye-off-outline' : 'eye-outline'} label={visible ? 'Hide password' : 'Show password'} onPress={() => setVisible(!visible)} />} />}
            {register && (
              <View style={{ gap: 8 }}>
                <Text style={s.label}>Gender</Text>
                <GenderPicker value={gender} onChange={setGender} />
                <Text style={s.label}>Theme color (optional)</Text>
                <ThemePicker value={theme ?? (gender === 'male' ? 'blue' : 'pink')} onChange={setTheme} />
              </View>
            )}
            <ErrorText>{errors.form}</ErrorText>
            {!!info && <Text style={{ color: C.accentText }}><Ionicons name="mail-outline" size={14} /> {info}</Text>}
            <Button title={forgot ? 'Send reset link' : register ? 'Sign up' : 'Sign in'} onPress={forgot ? sendReset : submit} busy={busy} />
            {!register && !forgot && <Button kind="text" title="Forgot password?" onPress={() => { setForgot(true); setErrors({}); setInfo(''); }} />}
            <Button kind="text" title={forgot ? 'Back to sign in' : register ? 'I already have an account' : 'Create a new account'}
              onPress={() => { if (forgot) setForgot(false); else setRegister(!register); setErrors({}); setInfo(''); }} />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
