import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useState } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { pressKey, type Key } from '../lib/keypad';
import { formatRupiah } from '../lib/money';
import { C } from '../theme';
import { haptic } from './motion';
import { BottomSheet } from './sheet';
import { Button, ErrorText, PressableScale, s } from './ui';

export function AmountDisplay({ value }: { value: number }) {
  return (
    <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} accessibilityLabel={`Amount ${formatRupiah(value)}`}
      style={[s.hero, { textAlign: 'center', color: value ? C.text : C.muted }]}>
      {formatRupiah(value)}
    </Text>
  );
}

const ROWS: Key[][] = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['000', '0', 'back']];

export function AmountKeypad({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <View style={{ gap: 4 }}>
      {ROWS.map((row) => (
        <View key={row[0]} style={{ flexDirection: 'row', gap: 4 }}>
          {row.map((key) => (
            <PressableScale key={key} accessibilityLabel={key === 'back' ? 'Delete digit' : key}
              onPress={() => { haptic.tap(); onChange(pressKey(value, key)); }}
              onLongPress={key === 'back' ? () => { haptic.warning(); onChange(0); } : undefined}
              style={{ flex: 1, height: 48, borderRadius: 14, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' }}>
              {key === 'back' ? <Ionicons name="backspace-outline" size={24} color={C.text} />
                : <Text maxFontSizeMultiplier={1.2} style={[s.number, { fontSize: 20, fontWeight: '600', color: C.text }]}>{key}</Text>}
            </PressableScale>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Sheet isian nominal: tampilan besar, keypad, dan Save. */
export function AmountSheet({ visible, onClose, title, initial, onSave, allowZero, extra, hideKeypad, disabled }: {
  visible: boolean; onClose: () => void; title: string; initial: number;
  onSave: (amount: number) => void | string | Promise<void | string>; // kembalikan teks galat bila gagal
  allowZero?: boolean; extra?: React.ReactNode; hideKeypad?: boolean; disabled?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (visible) { setValue(initial); setError(''); Keyboard.dismiss(); } }, [visible]); // eslint-disable-line

  async function save() {
    setBusy(true); setError('');
    const failed = await onSave(value);
    setBusy(false);
    if (failed) setError(failed); else onClose();
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      {extra}
      <AmountDisplay value={value} />
      {!hideKeypad && <AmountKeypad value={value} onChange={setValue} />}
      <ErrorText>{error}</ErrorText>
      <Button title="Save" onPress={save} busy={busy} disabled={disabled || (!allowZero && !value)} />
    </BottomSheet>
  );
}
