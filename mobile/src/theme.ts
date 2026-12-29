// Nama "pink"/"lavender" di palet berarti warna utama/aksen pada tema apa pun.
type Palette = {
  dark: boolean; bg: string; card: string; pink: string; pinkSoft: string; lavender: string; lavenderSoft: string;
  accentText: string; peach: string; text: string; muted: string; danger: string;
};

const pink: Palette = { dark: false, bg: '#FFF8F2', card: '#FFFFFF', pink: '#D6447A', pinkSoft: '#FCE3EC', lavender: '#7C5FCB', lavenderSoft: '#EEE7FB', accentText: '#6A4FB8', peach: '#FFD9C2', text: '#43303A', muted: '#7D6872', danger: '#B52A4B' };

export const THEMES = {
  pink,
  blue: { ...pink, bg: '#F3F8FF', pink: '#2F6FD0', pinkSoft: '#DCEAFD', lavender: '#3F5FB5', lavenderSoft: '#E4EAFB', accentText: '#3550A0', peach: '#CFE8F7', text: '#22304A', muted: '#5F6E88' },
  light: { ...pink, bg: '#FFFFFF', pink: '#3B3B45', pinkSoft: '#EFEFF3', lavender: '#5B5B70', lavenderSoft: '#F2F2F6', accentText: '#45455A', peach: '#F6F1E9', text: '#1F1F24', muted: '#66666F' },
  dark: { dark: true, bg: '#141218', card: '#211E27', pink: '#B8487A', pinkSoft: '#3A2834', lavender: '#6B55B0', lavenderSoft: '#2D2840', accentText: '#CBBBF5', peach: '#40302A', text: '#F3EEF5', muted: '#AFA5B5', danger: '#FF8FA8' },
  grey: { ...pink, bg: '#E9EAEC', card: '#F8F8F9', pink: '#55606E', pinkSoft: '#DADDE2', lavender: '#6B7280', lavenderSoft: '#E1E3E8', accentText: '#424A56', peach: '#D5D8DD', text: '#252A31', muted: '#5A616B' },
} satisfies Record<string, Palette>;

export type ThemeName = keyof typeof THEMES;

/** Tema pilihan pengguna; jika belum memilih: biru untuk laki-laki, pink untuk perempuan. */
export function themeFor(meta: { theme?: string; gender?: string } | undefined): ThemeName {
  if (meta?.theme && meta.theme in THEMES) return meta.theme as ThemeName;
  return meta?.gender === 'male' ? 'blue' : 'pink';
}

// Objek warna diisi ulang saat tema berganti, lalu layar dipasang ulang.
export const C: Palette = { ...pink };
export const shadow = { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 };
