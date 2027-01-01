import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IconName } from '../lib/data';
import { C } from '../theme';
import { dur } from './motion';
import { Button, IconButton, PressableScale, s } from './ui';

/** Ditutup lewat latar, tombol back, atau tombol X. */
export function BottomSheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    Animated.timing(progress, { toValue: visible ? 1 : 0, duration: dur(visible ? 250 : 200), easing: Easing.out(Easing.quad), useNativeDriver: true })
      .start(({ finished }) => { if (finished && !visible) setMounted(false); });
  }, [visible, progress]);

  if (!mounted) return null;
  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent onRequestClose={onClose} animationType="none">
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, opacity: progress, backgroundColor: C.scrim }}>
          <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={onClose} />
        </Animated.View>
        <Animated.View style={[s.floating, {
          backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%',
          paddingHorizontal: 16, paddingTop: 8, paddingBottom: insets.bottom + 16,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [500, 0] }) }],
        }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={[s.h2, { flex: 1 }]}>{title}</Text>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>{children}</ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export type Option<T extends string> = { value: T; label: string; icon?: IconName };

export function OptionSheet<T extends string>({ visible, onClose, title, options, value, onSelect }: {
  visible: boolean; onClose: () => void; title: string; options: Option<T>[]; value?: T; onSelect: (v: T) => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      {options.map((o) => (
        <PressableScale key={o.value} accessibilityRole="radio" accessibilityState={{ checked: o.value === value }}
          onPress={() => { onClose(); onSelect(o.value); }} style={[s.row, { minHeight: 48, paddingVertical: 4 }]}>
          {o.icon && <Ionicons name={o.icon} size={22} color={C.accentText} />}
          <Text style={[s.body, { flex: 1 }]}>{o.label}</Text>
          {value !== undefined && <Ionicons name={o.value === value ? 'radio-button-on' : 'radio-button-off'} size={22} color={o.value === value ? C.primary : C.muted} />}
        </PressableScale>
      ))}
    </BottomSheet>
  );
}

export function PickerRow({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityLabel={`${label}: ${value}`} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 8 }}>
      <Text style={[s.body, { flex: 1 }]}>{label}</Text>
      <Text style={[s.body, { color: C.accentText, fontWeight: '600' }]}>{value}</Text>
      <Ionicons name="chevron-forward" size={18} color={C.muted} />
    </PressableScale>
  );
}

export function ConfirmSheet({ visible, onClose, title, message, confirm, cancel = 'Cancel', danger, onConfirm }: {
  visible: boolean; onClose: () => void; title: string; message?: string; confirm: string; cancel?: string; danger?: boolean; onConfirm: () => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      {!!message && <Text style={s.body}>{message}</Text>}
      <Button kind={danger ? 'danger' : 'primary'} title={confirm} onPress={() => { onClose(); onConfirm(); }} />
      <Button kind="text" title={cancel} onPress={onClose} />
    </BottomSheet>
  );
}
