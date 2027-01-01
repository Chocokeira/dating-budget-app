import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useHeaderHeight } from '@react-navigation/elements';
import { useNavigation, usePreventRemove, useRoute } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountDisplay, AmountKeypad } from '../components/amount';
import { CategoryGrid, PICKABLE } from '../components/category';
import { haptic } from '../components/motion';
import { BottomSheet, ConfirmSheet, OptionSheet } from '../components/sheet';
import { useToast } from '../components/snackbar';
import { Button, ErrorText, IconButton, PressableScale, SegmentedControl, TextField, s, type InputRef } from '../components/ui';
import { categoryFor } from '../lib/bot/parser';
import { METHODS, friendlyError, timeLabel, type Category, type Expense, type ExpenseType, type IconName, type Method } from '../lib/data';
import { dayTitle } from '../lib/dates';
import { deleteExpense } from '../lib/expenses';
import { formatRupiah } from '../lib/money';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C } from '../theme';

type Params = { expense?: Expense; preset?: { name: string; activityId: string }; date?: string } | undefined;
type Sheet = null | 'method' | 'when' | 'note' | 'partner' | 'delete';

export function ExpenseFormScreen() {
  const nav = useNavigation<any>();
  const params = useRoute().params as Params;
  const old = params?.expense;
  const preset = params?.preset; // dibuka dari aktivitas di rencana dating
  const { userId, coupleId, members, bump } = useApp();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const nameRef = useRef<InputRef>(null);

  const [initial] = useState(() => {
    const date = old ? new Date(old.spent_at) : new Date();
    if (!old && params?.date) { // tanggal yang dipilih di kalender, jam sekarang
      const picked = new Date(params.date);
      date.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
    }
    const category: Category = old?.category ?? (preset ? categoryFor(preset.name) as Category : 'food_beverage');
    return {
      name: old?.name ?? preset?.name ?? '', amount: old?.amount ?? 0, date: date.getTime(), category,
      type: (old?.type ?? (preset ? 'dating' : 'personal')) as ExpenseType,
      method: (old?.method ?? 'cash') as Method, paidBy: old?.paid_by ?? userId, note: old?.note ?? '',
    };
  });
  const [form, setForm] = useState(initial);
  const patch = (p: Partial<typeof initial>) => setForm((f) => ({ ...f, ...p }));
  const [requestId] = useState(() => Crypto.randomUUID());
  const [sheet, setSheet] = useState<Sheet>(null);
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
  const [typing, setTyping] = useState(false); // keyboard sistem tampil: keypad disembunyikan
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [leave, setLeave] = useState<any>(null);
  const canChangeType = (!old || old.created_by === userId) && !preset;
  const methodTouched = useRef(!!old);

  useEffect(() => {
    if (old) return;
    AsyncStorage.getItem('method').then((m) => {
      if (m && m in METHODS && !methodTouched.current) { patch({ method: m as Method }); initial.method = m as Method; }
    }, () => {});
  }, []); // eslint-disable-line
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => { setTyping(false); nameRef.current?.blur(); });
    return () => sub.remove();
  }, []);

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  usePreventRemove(dirty && !done, ({ data }) => setLeave(data.action));
  useEffect(() => { if (done) nav.goBack(); }, [done, nav]);

  useLayoutEffect(() => {
    nav.setOptions({
      title: old ? 'Edit expense' : 'Add expense',
      headerRight: old ? () => <IconButton icon="trash-outline" label="Delete transaction" color={C.danger} onPress={() => setSheet('delete')} /> : undefined,
    });
  }, [nav, old]);

  const hint = !form.amount ? 'Enter an amount' : !form.name.trim() ? 'Enter a name' : '';

  function pickType(type: ExpenseType) {
    if (type === 'dating' && !coupleId) return setSheet('partner');
    patch({ type });
  }

  async function save() {
    if (hint || busy) return;
    Keyboard.dismiss();
    setBusy(true); setError('');
    const creator = old?.created_by ?? userId;
    const row = {
      name: form.name.trim(), amount: form.amount, spent_at: new Date(form.date).toISOString(),
      type: form.type, category: form.category, method: form.method, note: form.note.trim() || null,
      couple_id: form.type === 'dating' ? coupleId : null,
      paid_by: form.type === 'dating' ? form.paidBy : creator,
    };
    const res = old
      // Jenis personal tidak boleh punya activity_id.
      ? await supabase.from('expenses').update(form.type === 'personal' ? { ...row, activity_id: null } : row).eq('id', old.id).select('id')
      : await supabase.from('expenses').insert({ ...row, client_request_id: requestId, activity_id: form.type === 'dating' ? preset?.activityId ?? null : null }).select('id');
    setBusy(false);
    if (res.error && res.error.code !== '23505') return setError(friendlyError(res.error)); // 23505 = sudah tersimpan
    if (old && !res.data?.length) return setError('This transaction no longer exists.');
    AsyncStorage.setItem('method', form.method).catch(() => {});
    haptic.success();
    const id = !old ? res.data?.[0]?.id : undefined;
    toast('Saved', id ? { actionLabel: 'Undo', onAction: () => { deleteExpense(id).then(bump, (e) => toast(friendlyError(e))); } } : undefined);
    setDone(true);
  }

  async function remove() {
    try {
      await deleteExpense(old!.id);
      haptic.warning();
      toast('Deleted');
      setDone(true);
    } catch (e) { setError(friendlyError(e as Error)); }
  }

  const date = new Date(form.date);
  const small = (icon: IconName, label: string, onPress: () => void, dot?: boolean, grow = 1) => (
    <PressableScale onPress={() => { Keyboard.dismiss(); onPress(); }} accessibilityLabel={label}
      style={{ flex: grow, minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
      <Ionicons name={icon} size={18} color={C.accentText} />
      <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ color: C.text, fontSize: 13, flexShrink: 1 }}>{label}</Text>
      {dot && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.primary }} />}
    </PressableScale>
  );

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }} keyboardShouldPersistTaps="handled">
        <SegmentedControl value={form.type} onChange={pickType} disabled={!canChangeType}
          options={[{ value: 'personal', label: 'Personal' }, { value: 'dating', label: 'Dating' }]} />
        <AmountDisplay value={form.amount} />
        <TextField ref={nameRef} value={form.name} onChangeText={(name) => patch({ name })} maxLength={120} placeholder="What was it for?"
          onClear={() => patch({ name: '' })} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} returnKeyType="done" />
        {form.type === 'dating' && members.length > 1 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={s.label}>Paid by</Text>
            <View style={{ flex: 1 }}>
              <SegmentedControl value={form.paidBy} onChange={(paidBy) => patch({ paidBy })} options={members.map((m) => ({ value: m.user_id, label: m.name }))} />
            </View>
          </View>
        )}
        {initial.category === 'dating'
          ? <CategoryGrid value={form.category} onChange={(category) => patch({ category })} items={[...PICKABLE, 'dating']} columns={3} />
          : <CategoryGrid value={form.category} onChange={(category) => patch({ category })} />}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {small('calendar-outline', `${dayTitle(date)} ${timeLabel(date)}`, () => setSheet('when'), false, 1.6)}
          {small(METHODS[form.method].icon, METHODS[form.method].label, () => setSheet('method'))}
          {small('create-outline', 'Note', () => setSheet('note'), !!form.note.trim())}
        </View>
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: (typing ? 0 : insets.bottom) + 8, gap: 8 }}>
        <ErrorText>{error}</ErrorText>
        {!typing && <AmountKeypad value={form.amount} onChange={(amount) => patch({ amount })} />}
        <Button title={hint || 'Save'} onPress={save} busy={busy} disabled={!!hint} />
      </View>

      {picker && <DateTimePicker value={date} mode={picker} is24Hour
        onValueChange={(_e, d) => { setPicker(null); patch({ date: d.getTime() }); }} onDismiss={() => setPicker(null)} />}
      <OptionSheet visible={sheet === 'method'} onClose={() => setSheet(null)} title="Payment method" value={form.method}
        options={(Object.keys(METHODS) as Method[]).map((k) => ({ value: k, ...METHODS[k] }))}
        onSelect={(method) => { methodTouched.current = true; patch({ method }); }} />
      <OptionSheet visible={sheet === 'when'} onClose={() => setSheet(null)} title="When"
        options={[
          { value: 'today', label: 'Today', icon: 'today-outline' }, { value: 'yesterday', label: 'Yesterday', icon: 'arrow-undo-outline' },
          { value: 'date', label: 'Pick date', icon: 'calendar-outline' }, { value: 'time', label: 'Pick time', icon: 'time-outline' },
        ]}
        onSelect={(v) => {
          if (v === 'date' || v === 'time') return setPicker(v);
          const d = new Date();
          if (v === 'yesterday') d.setDate(d.getDate() - 1);
          d.setHours(date.getHours(), date.getMinutes(), 0, 0);
          patch({ date: d.getTime() });
        }} />
      <BottomSheet visible={sheet === 'note'} onClose={() => setSheet(null)} title="Note">
        <TextField value={form.note} onChangeText={(note) => patch({ note })} placeholder="Optional note" multiline autoFocus />
        <Button title="Done" onPress={() => setSheet(null)} />
      </BottomSheet>
      <ConfirmSheet visible={sheet === 'partner'} onClose={() => setSheet(null)} title="Connect your partner"
        message="Connect your partner to record Dating expenses." confirm="Connect" cancel="Not now"
        onConfirm={() => nav.navigate('Partner')} />
      <ConfirmSheet visible={sheet === 'delete'} onClose={() => setSheet(null)} title="Delete transaction?" danger confirm="Delete"
        message={old ? `${old.name} · ${formatRupiah(old.amount)}` : ''} onConfirm={remove} />
      <ConfirmSheet visible={!!leave} onClose={() => setLeave(null)} title="Discard changes?" danger confirm="Discard" cancel="Keep editing"
        onConfirm={() => nav.dispatch(leave)} />
    </KeyboardAvoidingView>
  );
}
