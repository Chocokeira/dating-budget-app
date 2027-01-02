import AsyncStorage from '@react-native-async-storage/async-storage';
import { useHeaderHeight } from '@react-navigation/elements';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, type RecordingOptions } from 'expo-audio';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, ScrollView, Text, TextInput, View } from 'react-native';
import { haptic } from '../components/motion';
import { OptionSheet } from '../components/sheet';
import { useToast } from '../components/snackbar';
import { Button, IconButton, IconCircle, PressableScale, s } from '../components/ui';
import { HELP, handleMessage, type AiResult, type Deps, type Incoming, type Pending } from '../lib/bot/handler';
import { CATEGORIES, friendlyError, monthRange, timeLabel, type Category, type Expense } from '../lib/data';
import { deleteExpense } from '../lib/expenses';
import { formatRupiah } from '../lib/money';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C, CATEGORY_COLORS } from '../theme';

type Saved = { id: string; name: string; amount: number; category: Category; type: string; paidBy?: string; undone?: boolean };
type Message = { id: string; mine: boolean; text: string; at?: number; saved?: Saved };

// AAC agar didukung model AI (preset bawaan "low quality" menghasilkan AMR).
const RECORDING: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  extension: '.aac',
  android: { ...RecordingPresets.HIGH_QUALITY.android, extension: '.aac', outputFormat: 'aac_adts', audioEncoder: 'aac' },
};

const SUGGESTIONS = ['coffee 25k', 'bensin 50rb', 'today'];

export function ChatScreen() {
  const nav = useNavigation<any>();
  const { userId, coupleId, members, bump } = useApp();
  const me = members.find((m) => m.user_id === userId);
  const partner = members.find((m) => m.user_id !== userId);
  const toast = useToast();
  const headerHeight = useHeaderHeight();
  const recorder = useAudioRecorder(RECORDING);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<Pending['stage'] | null>(null);
  const [attaching, setAttaching] = useState(false);
  const [seconds, setSeconds] = useState<number | null>(null); // null = tidak merekam
  const pending = useRef<Pending | null>(null);
  const working = useRef(false);
  const lastSaved = useRef<Saved | null>(null);
  const recording = useRef(false);
  const list = useRef<FlatList<Message>>(null);
  const key = `chat:${userId}`;

  useEffect(() => {
    AsyncStorage.getItem(key).then((v) => { if (v) setMessages((now) => [...JSON.parse(v), ...now]); }).catch(() => {});
  }, [key]);

  const update = (change: (now: Message[]) => Message[]) => setMessages((now) => {
    const next = change(now).slice(-100);
    AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
    return next;
  });
  const add = (mine: boolean, body: string, saved?: Saved) =>
    update((now) => [...now, { id: Crypto.randomUUID(), mine, text: body, at: Date.now(), saved }]);

  function deps(): Deps {
    return {
      now: () => new Date(),
      coupled: !!coupleId,
      partner: partner ? { me: me?.name ?? 'You', name: partner.name } : undefined,
      pending,
      async hasRecent(name, amount) {
        const { data, error } = await supabase.from('expenses').select('name').eq('created_by', userId).eq('amount', amount)
          .gt('created_at', new Date(Date.now() - 3 * 60000).toISOString());
        if (error) throw error;
        return data.some((r) => r.name.toLowerCase() === name.toLowerCase());
      },
      async save(d, requestId) {
        const dating = d.type === 'dating';
        const paidBy = dating && d.paidBy === 'partner' && partner ? partner.user_id : userId;
        const { data, error } = await supabase.from('expenses').insert({
          type: d.type, couple_id: dating ? coupleId : null, name: d.name, amount: d.amount, category: d.category,
          paid_by: paidBy, ...(d.method ? { method: d.method } : {}),
          spent_at: d.date ?? new Date(Date.now() - (d.daysAgo ?? 0) * 86400000).toISOString(), client_request_id: requestId,
        }).select('id');
        if (error && error.code !== '23505') throw error;
        const id = data?.[0]?.id;
        if (id) lastSaved.current = { id, name: d.name, amount: d.amount, category: d.category as Category, type: d.type, paidBy: dating && partner ? members.find((m) => m.user_id === paidBy)?.name : undefined };
      },
      async spent(range) {
        const from = range === 'month' ? monthRange(0).start : new Date(new Date().setHours(0, 0, 0, 0));
        const to = range === 'month' ? monthRange(0).end : new Date(from.getTime() + 86400000);
        const { data, error } = await supabase.from('expenses').select('amount, type').gte('spent_at', from.toISOString()).lt('spent_at', to.toISOString());
        if (error) throw error;
        const total = (t: string) => data.filter((e) => e.type === t).reduce((a, e) => a + e.amount, 0);
        return { personal: total('personal'), dating: total('dating') };
      },
      async ai(msg) {
        const { data, error } = await supabase.functions.invoke('ai', { body: { text: msg.text, media: msg.media } });
        if (error || data?.error) throw new Error(data?.error ?? 'AI_UNREACHABLE');
        return data.result as AiResult;
      },
    };
  }

  /** true jika pesan berhasil diproses. */
  async function send(msg: Omit<Incoming, 'id'>, shown: string): Promise<boolean> {
    if (working.current) return false;
    working.current = true; setBusy(true); lastSaved.current = null;
    add(true, shown);
    let ok = false;
    try {
      const reply = await handleMessage({ ...msg, id: Crypto.randomUUID() }, deps());
      const saved = lastSaved.current as Saved | null;
      // Kartu ringkas menggantikan baris pertama; daftar item struk tetap ditampilkan.
      add(false, saved ? reply.split('\n').slice(1).join('\n') : reply, saved ?? undefined);
      if (saved) haptic.success();
      ok = true;
    } catch (e) {
      const code = (e as Error).message;
      if (code === 'AI_NOT_CONFIGURED' || code === 'AI_UNREACHABLE') {
        add(false, msg.kind === 'text' ? 'Try like "coffee 25k".' : 'Photos and voice need AI setup first.');
      } else add(false, code === 'AI_FAILED' ? 'AI error. Try "coffee 25k".' : friendlyError(e as Error));
    }
    setStage(pending.current?.stage ?? null);
    working.current = false; setBusy(false);
    return ok;
  }

  async function sendText(body = text.trim(), shown = body) {
    if (!body || working.current) return;
    if (body === text.trim()) setText('');
    await send({ kind: 'text', text: body }, shown);
  }

  async function photo(source: 'camera' | 'gallery') {
    try {
      if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return add(false, 'Camera permission is needed.');
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.4 };
      const res = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      const asset = res.assets?.[0];
      if (!asset?.base64) return; // batal: teks yang sedang diketik tetap ada
      const caption = text.trim();
      const ok = await send({ kind: 'image', text: caption || undefined, media: { base64: asset.base64, mime: asset.mimeType ?? 'image/jpeg' } }, 'Receipt photo');
      if (ok && caption) setText('');
    } catch (e) { add(false, friendlyError(e as Error)); }
  }

  async function startRecording() {
    try {
      if (!(await AudioModule.requestRecordingPermissionsAsync()).granted) return add(false, 'Microphone permission is needed.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      recording.current = true;
      setSeconds(0);
      haptic.tap();
    } catch (e) { add(false, friendlyError(e as Error)); }
  }

  async function stopRecording(deliver: boolean) {
    if (!recording.current) return;
    recording.current = false;
    setSeconds(null);
    try {
      await recorder.stop();
      if (!deliver || !recorder.uri) return;
      const base64 = await new File(recorder.uri).base64();
      await send({ kind: 'audio', media: { base64, mime: 'audio/aac' } }, 'Voice note');
    } catch (e) { if (deliver) add(false, friendlyError(e as Error)); }
  }

  const isRecording = seconds !== null;
  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => setSeconds((v) => (v === null ? v : v + 1)), 1000);
    return () => clearInterval(timer);
  }, [isRecording]);
  // Pindah tab saat merekam: hentikan dan buang rekaman.
  const stop = useRef(stopRecording);
  stop.current = stopRecording;
  useFocusEffect(useCallback(() => () => { stop.current(false); }, []));

  async function edit(saved: Saved) {
    const { data, error } = await supabase.from('expenses').select('*').eq('id', saved.id).maybeSingle();
    if (error) return toast(friendlyError(error));
    if (!data) return toast('This transaction no longer exists.');
    nav.navigate('ExpenseForm', { expense: data as Expense });
  }

  async function undo(message: Message) {
    try {
      await deleteExpense(message.saved!.id);
      update((now) => now.map((m) => (m.id === message.id ? { ...m, saved: { ...m.saved!, undone: true } } : m)));
      haptic.warning(); toast('Removed'); bump();
    } catch (e) { toast(friendlyError(e as Error)); }
  }

  const quick = stage === 'payer' ? [[me?.name ?? 'Me', 'me'], [partner?.name ?? 'Partner', 'partner'], ['Cancel', 'cancel']]
    : stage === 'confirm' ? [['Yes', 'yes'], ['No', 'no']]
    : stage === 'amount' ? [['10k', '10k'], ['25k', '25k'], ['50k', '50k'], ['Cancel', 'cancel']]
    : SUGGESTIONS.map((v) => [v, v]);

  const bubble = (mine: boolean) => ({
    alignSelf: mine ? 'flex-end' as const : 'flex-start' as const, maxWidth: '88%' as const, borderRadius: 16, padding: 12, gap: 8,
    backgroundColor: mine ? C.primary : C.card, borderWidth: mine ? 0 : 1, borderColor: C.border,
  });

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={{ flex: 1 }}>
      <FlatList
        ref={list}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16, gap: 8, flexGrow: 1, justifyContent: 'flex-end' }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={<View style={bubble(false)}><Text style={s.body}>{HELP}</Text></View>}
        renderItem={({ item }) => (
          <View style={bubble(item.mine)}>
            {item.saved && (
              <View style={{ gap: 4, minWidth: 220 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <IconCircle icon={CATEGORIES[item.saved.category]?.icon ?? 'ellipsis-horizontal'} color={CATEGORY_COLORS[item.saved.category] ?? C.accent} />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={[s.body, { fontWeight: '700' }]}>{item.saved.name}</Text>
                    <Text style={s.muted}>{item.saved.undone ? 'Removed' : `Saved · ${item.saved.type === 'dating' ? 'Dating' : 'Personal'}${item.saved.paidBy ? ` · ${item.saved.paidBy} paid` : ''}`}</Text>
                  </View>
                  <Text style={[s.h2, s.number]}>{formatRupiah(item.saved.amount)}</Text>
                </View>
                {!item.saved.undone && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button kind="secondary" title="Edit" onPress={() => edit(item.saved!)} style={{ flex: 1 }} />
                    <Button kind="danger" title="Undo" onPress={() => undo(item)} style={{ flex: 1 }} />
                  </View>
                )}
              </View>
            )}
            {!!item.text && <Text style={[s.body, item.mine && { color: C.onPrimary }]}>{item.text}</Text>}
            {!!item.at && <Text style={{ fontSize: 11, alignSelf: 'flex-end', color: item.mine ? C.onPrimary : C.muted }}>{timeLabel(new Date(item.at))}</Text>}
          </View>
        )}
        ListFooterComponent={busy ? (
          <View accessibilityLabel="Typing" style={[bubble(false), { flexDirection: 'row', alignItems: 'center' }]}>
            <ActivityIndicator size="small" color={C.primary} /><Text style={s.muted}>typing…</Text>
          </View>
        ) : undefined}
      />

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 4 }}>
          {quick.map(([label, value]) => (
            <PressableScale key={label} disabled={busy} onPress={() => sendText(value, stage === 'payer' ? label : value)}
              style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, justifyContent: 'center' }}>
              <Text style={[s.body, { color: C.accentText, fontWeight: '600' }]}>{label}</Text>
            </PressableScale>
          ))}
        </ScrollView>
      </View>
      {isRecording ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, backgroundColor: C.card }}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: C.danger, marginLeft: 8, opacity: (seconds % 2) ? 0.35 : 1 }} />
          <Text style={[s.body, s.number, { flex: 1 }]}>Recording {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</Text>
          <Button kind="text" title="Cancel" onPress={() => stopRecording(false)} />
          <Button title="Send" icon="send" onPress={() => stopRecording(true)} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, padding: 8, backgroundColor: C.card }}>
          <IconButton icon="attach" label="Attach receipt" disabled={busy} onPress={() => setAttaching(true)} />
          <TextInput value={text} onChangeText={setText} onSubmitEditing={() => sendText()} placeholder="e.g. coffee 25k" placeholderTextColor={C.placeholder}
            accessibilityLabel="Message" returnKeyType="send"
            style={{ flex: 1, minWidth: 0, minHeight: 48, borderRadius: 14, backgroundColor: C.surface, paddingHorizontal: 14, color: C.text, fontSize: 15 }} />
          {text.trim() ? <IconButton icon="send" label="Send" color={C.primary} disabled={busy} onPress={() => sendText()} />
            : <IconButton icon="mic" label="Record voice note" color={C.primary} disabled={busy} onPress={startRecording} />}
        </View>
      )}
      <OptionSheet visible={attaching} onClose={() => setAttaching(false)} title="Receipt photo"
        options={[{ value: 'camera', label: 'Camera', icon: 'camera-outline' }, { value: 'gallery', label: 'Gallery', icon: 'image-outline' }]}
        onSelect={(v) => { setTimeout(() => photo(v), 250); /* tunggu sheet tertutup */ }} />
    </KeyboardAvoidingView>
  );
}
