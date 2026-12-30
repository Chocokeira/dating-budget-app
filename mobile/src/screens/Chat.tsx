import AsyncStorage from '@react-native-async-storage/async-storage';
import { useHeaderHeight } from '@react-navigation/elements';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, type RecordingOptions } from 'expo-audio';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Pressable, Text, TextInput, View } from 'react-native';
import { s } from '../components/ui';
import { HELP, handleMessage, type AiResult, type Deps, type Incoming, type Pending } from '../lib/bot/handler';
import { friendlyError, monthRange } from '../lib/data';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C } from '../theme';

type Message = { id: string; mine: boolean; text: string };

// AAC agar didukung model AI (preset bawaan "low quality" menghasilkan AMR).
const RECORDING: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  extension: '.aac',
  android: { ...RecordingPresets.HIGH_QUALITY.android, extension: '.aac', outputFormat: 'aac_adts', audioEncoder: 'aac' },
};

export function ChatScreen() {
  const { userId, coupleId } = useApp();
  const headerHeight = useHeaderHeight();
  const recorder = useAudioRecorder(RECORDING);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const pending = useRef<Pending | null>(null);
  const working = useRef(false);
  const list = useRef<FlatList<Message>>(null);
  const key = `chat:${userId}`;

  useEffect(() => {
    AsyncStorage.getItem(key).then((v) => { if (v) setMessages((now) => [...JSON.parse(v), ...now]); }).catch(() => {});
  }, [key]);

  const add = (mine: boolean, body: string) => setMessages((now) => {
    const next = [...now, { id: Crypto.randomUUID(), mine, text: body }].slice(-100);
    AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
    return next;
  });

  function deps(): Deps {
    return {
      now: () => new Date(),
      coupled: !!coupleId,
      pending,
      async hasRecent(name, amount) {
        const { data, error } = await supabase.from('expenses').select('name').eq('created_by', userId).eq('amount', amount)
          .gt('created_at', new Date(Date.now() - 3 * 60000).toISOString());
        if (error) throw error;
        return data.some((r) => r.name.toLowerCase() === name.toLowerCase());
      },
      async save(d, requestId) {
        const dating = d.type === 'dating';
        const { error } = await supabase.from('expenses').insert({
          type: d.type, couple_id: dating ? coupleId : null, name: d.name, amount: d.amount, category: d.category,
          spent_at: d.date ?? new Date(Date.now() - (d.daysAgo ?? 0) * 86400000).toISOString(), client_request_id: requestId,
        });
        if (error && error.code !== '23505') throw error;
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

  async function send(msg: Omit<Incoming, 'id'>, shown: string) {
    if (working.current) return;
    working.current = true; setBusy(true);
    add(true, shown);
    try {
      add(false, await handleMessage({ ...msg, id: Crypto.randomUUID() }, deps()));
    } catch (e) {
      const code = (e as Error).message;
      if (code === 'AI_NOT_CONFIGURED' || code === 'AI_UNREACHABLE') {
        add(false, msg.kind === 'text' ? `I didn't get that. Try a short one like "coffee 25k". (Smart AI is not set up yet.)` : 'Photos and voice notes need the AI setup first (see the guide).');
      } else add(false, code === 'AI_FAILED' ? 'The AI had a problem. Please try again, or type it like "coffee 25k".' : friendlyError(e as Error));
    }
    working.current = false; setBusy(false);
  }

  function sendText() {
    const body = text.trim();
    if (!body || working.current) return;
    setText('');
    send({ kind: 'text', text: body }, body);
  }

  async function photo(camera: boolean) {
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return add(false, 'Camera permission is needed.');
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.4 };
      const res = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      const asset = res.assets?.[0];
      if (!asset?.base64) return;
      await send({ kind: 'image', text: text.trim() || undefined, media: { base64: asset.base64, mime: asset.mimeType ?? 'image/jpeg' } }, '📷 Receipt photo');
      setText('');
    } catch (e) { add(false, friendlyError(e as Error)); }
  }

  async function mic() {
    try {
      if (!recording) {
        if (!(await AudioModule.requestRecordingPermissionsAsync()).granted) return add(false, 'Microphone permission is needed.');
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        recorder.record();
        setRecording(true);
        return;
      }
      setRecording(false);
      await recorder.stop();
      if (!recorder.uri) return;
      const base64 = await new File(recorder.uri).base64();
      await send({ kind: 'audio', media: { base64, mime: 'audio/aac' } }, '🎤 Voice note');
    } catch (e) { setRecording(false); add(false, friendlyError(e as Error)); }
  }

  const Icon = ({ label, onPress }: { label: string; onPress: () => void }) => (
    <Pressable hitSlop={6} disabled={busy} onPress={onPress} style={{ padding: 6 }}><Text style={{ fontSize: 22 }}>{label}</Text></Pressable>
  );

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={{ flex: 1 }}>
      <FlatList
        ref={list}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={s.screen}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListHeaderComponent={<View style={{ backgroundColor: C.lavenderSoft, borderRadius: 18, padding: 12 }}><Text style={{ color: C.text }}>{HELP}</Text></View>}
        renderItem={({ item }) => (
          <View style={{ alignSelf: item.mine ? 'flex-end' : 'flex-start', maxWidth: '85%', backgroundColor: item.mine ? C.pink : C.card, borderRadius: 18, padding: 12 }}>
            <Text style={{ color: item.mine ? '#fff' : C.text }}>{item.text}</Text>
          </View>
        )}
        ListFooterComponent={busy ? <ActivityIndicator color={C.pink} /> : undefined}
      />
      {recording && <Text style={{ color: C.danger, textAlign: 'center' }}>Recording… tap ⏹️ to send</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, padding: 8, backgroundColor: C.card }}>
        <Icon label="📷" onPress={() => photo(true)} />
        <Icon label="🖼️" onPress={() => photo(false)} />
        <TextInput value={text} onChangeText={setText} onSubmitEditing={sendText} placeholder="coffee 25k" placeholderTextColor={C.muted}
          style={[s.input, { flex: 1, paddingVertical: 8 }]} returnKeyType="send" />
        {text.trim() ? <Icon label="➤" onPress={sendText} /> : <Icon label={recording ? '⏹️' : '🎤'} onPress={mic} />}
      </View>
    </KeyboardAvoidingView>
  );
}
