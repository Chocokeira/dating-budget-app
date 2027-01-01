import * as Haptics from 'expo-haptics';
import { AccessibilityInfo } from 'react-native';

let reduced = false;
AccessibilityInfo.isReduceMotionEnabled().then((v) => { reduced = v; }, () => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => { reduced = v; });

/** Durasi animasi; 0 jika pengguna mematikan gerak. */
export const dur = (ms: number) => (reduced ? 0 : ms);
export const reduceMotion = () => reduced;

export const haptic = {
  tap: () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); },
  success: () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); },
  warning: () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); },
};
