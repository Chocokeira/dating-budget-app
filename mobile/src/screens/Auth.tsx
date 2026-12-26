import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, ErrorText, Field, s } from '../components/ui';
import { supabase } from '../lib/supabase';
import { friendlyError } from '../lib/data';
import { C } from '../theme';
import { CoupleArt, FadeIn } from '../components/art';

const SLIDES = [
  ['💑', 'Rencanakan dating berdua', 'Satu dompet anggaran virtual untuk kalian.'],
  ['🧾', 'Catat tanpa ribet', 'Pengeluaran pribadi tetap privat, yang dating terlihat berdua.'],
  ['📊', 'Lihat ke mana uang pergi', 'Ringkasan bulanan yang mudah dibaca.'],
];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [emoji, title, body] = SLIDES[i];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, padding: 24, justifyContent: 'center', gap: 20 }}>
      <FadeIn key={i}>{i === 0 ? <CoupleArt size={260} /> : <Text style={{ fontSize: 96, textAlign: 'center' }}>{emoji}</Text>}</FadeIn>
      <Text style={[s.h1, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[s.muted, { textAlign: 'center' }]}>{body}</Text>
      <Button title={i === SLIDES.length - 1 ? 'Mulai' : 'Lanjut'} onPress={() => (i === SLIDES.length - 1 ? onDone() : setI(i + 1))} />
    </SafeAreaView>
  );
}

export function AuthScreen() {
  const [register, setRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function submit() {
    setError(''); setInfo('');
    if (register && !name.trim()) return setError('Isi nama panggilan dulu.');
    if (!email.includes('@')) return setError('Email belum benar.');
    if (password.length < 8) return setError('Kata sandi minimal 8 karakter.');
    setBusy(true);
    const res = register
      ? await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim() } } })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (res.error) setError(friendlyError(res.error));
    else if (register && !res.data.session) { setRegister(false); setInfo('Cek email untuk konfirmasi, lalu masuk.'); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[s.screen, { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', gap: 4 }}>
            <CoupleArt size={180} />
            <Text style={s.h1}>{register ? 'Buat akun' : 'Selamat datang'}</Text>
          </View>
          <Card>
            {register && <Field label="Nama panggilan" value={name} onChangeText={setName} maxLength={60} />}
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <Field label="Kata sandi" value={password} onChangeText={setPassword} secureTextEntry />
            <ErrorText>{error}</ErrorText>
            {!!info && <Text style={{ color: C.lavender }}>{info}</Text>}
            <Button title={register ? 'Daftar' : 'Masuk'} onPress={submit} busy={busy} />
            <Button kind="ghost" title={register ? 'Sudah punya akun' : 'Daftar akun baru'} onPress={() => { setRegister(!register); setError(''); }} />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
