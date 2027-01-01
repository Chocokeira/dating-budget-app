import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import { dur } from './motion';
import { PressableScale, s } from './ui';

type Toast = { id: number; text: string; actionLabel?: string; onAction?: () => void };
type Show = (text: string, options?: { actionLabel?: string; onAction?: () => void }) => void;

const Ctx = createContext<Show>(() => {});
export const useToast = () => useContext(Ctx);

export function SnackbarProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const anim = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  const show = useCallback<Show>((text, options) => setToast({ id: Date.now(), text, ...options }), []);

  const hide = useCallback(() => {
    Animated.timing(anim, { toValue: 0, duration: dur(200), useNativeDriver: true }).start(({ finished }) => { if (finished) setToast(null); });
  }, [anim]);

  useEffect(() => {
    if (!toast) return;
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: dur(200), useNativeDriver: true }).start();
    const timer = setTimeout(hide, toast.onAction ? 5000 : 3000);
    return () => clearTimeout(timer);
  }, [toast, anim, hide]);

  return (
    <Ctx.Provider value={show}>
      {children}
      {toast && (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 88 }}>
          <Animated.View accessibilityLiveRegion="polite" style={[s.floating, {
            flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.text, borderRadius: 14, paddingLeft: 16, paddingRight: 4, minHeight: 48,
            opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
          }]}>
            <Text style={{ flex: 1, color: C.bg, fontSize: 15, paddingVertical: 8 }}>{toast.text}</Text>
            {toast.onAction && (
              <PressableScale onPress={() => { toast.onAction!(); setToast(null); }} style={{ minHeight: 48, minWidth: 64, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: C.bg, fontWeight: '800', fontSize: 15 }}>{toast.actionLabel}</Text>
              </PressableScale>
            )}
          </Animated.View>
        </View>
      )}
    </Ctx.Provider>
  );
}
