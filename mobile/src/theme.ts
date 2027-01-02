// Semua warna aplikasi ada di file ini. Layar dan komponen dilarang menulis hex sendiri.
export type Palette = {
  dark: boolean; bg: string; card: string; surface: string; border: string;
  primary: string; primarySoft: string; accent: string; accentSoft: string; accentText: string;
  peach: string; text: string; muted: string; danger: string; success: string; warning: string;
  onPrimary: string; scrim: string; placeholder: string; heroFrom: string; heroTo: string;
  personA: string; personASoft: string; personB: string; personBSoft: string; shadow: string; chartColors: [string, string, string, string, string, string];
};

const pink: Palette = {
  dark: false, bg: '#FFF8F2', card: '#FFFFFF', surface: '#F8EFEA', border: '#F0DFE5',
  primary: '#C93A6F', primarySoft: '#FCE3EC', accent: '#7C5FCB', accentSoft: '#EEE7FB', accentText: '#5E44AC',
  peach: '#FFD9C2', text: '#43303A', muted: '#735E68', danger: '#B52A4B', success: '#2E8B62', warning: '#C7761A',
  onPrimary: '#FFFFFF', scrim: '#00000066', shadow: '#000000',
  placeholder: '#BCAFB6', heroFrom: '#C93A6F', heroTo: '#7C5FCB',
  // Warna tiap orang: sama di tema terang, agar pasangan mudah dibedakan.
  personA: '#BE2F66', personASoft: '#FCE3EC', personB: '#1F66B8', personBSoft: '#DCEAFD',
  chartColors: ['#D6447A', '#7C5FCB', '#E8833A', '#0F9D8A', '#3B82C4', '#C9A227'],
};

export const THEMES = {
  pink,
  blue: {
    ...pink, bg: '#F3F8FF', surface: '#E9F0FB', border: '#D8E4F5', primary: '#2765C0', primarySoft: '#DCEAFD',
    accent: '#3F5FB5', accentSoft: '#E4EAFB', accentText: '#2F4793', peach: '#CFE8F7', text: '#22304A', muted: '#56647E', placeholder: '#A9B4C8', heroFrom: '#2765C0', heroTo: '#3F5FB5',
    chartColors: ['#2F6FD0', '#0F9D8A', '#7C83DB', '#38A3D1', '#C9A227', '#64748B'],
  },
  light: {
    ...pink, bg: '#FFFFFF', surface: '#F4F4F7', border: '#E3E3E9', primary: '#3B3B45', primarySoft: '#EFEFF3',
    accent: '#5B5B70', accentSoft: '#F2F2F6', accentText: '#45455A', peach: '#F6F1E9', text: '#1F1F24', muted: '#5F5F68', placeholder: '#AFAFB8', heroFrom: '#3B3B45', heroTo: '#5B5B70',
    chartColors: ['#3B3B45', '#6B7280', '#9CA3AF', '#4B5563', '#B0B4BC', '#2B2B33'],
  },
  dark: {
    dark: true, bg: '#141218', card: '#211E27', surface: '#2A2632', border: '#3A3544', primary: '#B8487A',
    primarySoft: '#3A2834', accent: '#8C74D6', accentSoft: '#2D2840', accentText: '#CBBBF5', peach: '#40302A',
    text: '#F3EEF5', muted: '#B5ABBB', danger: '#FF8FA8', success: '#6FD3A5', warning: '#F4B266',
    onPrimary: '#FFFFFF', scrim: '#000000AA', shadow: '#000000',
    placeholder: '#6F6778', heroFrom: '#A23E6C', heroTo: '#5E4AA6',
    personA: '#F492B8', personASoft: '#44283A', personB: '#86BEF2', personBSoft: '#223449',
    chartColors: ['#E4719F', '#A996E8', '#F4A261', '#5FC7B4', '#7FAEE0', '#DDBB52'],
  },
  grey: {
    ...pink, bg: '#E9EAEC', card: '#F8F8F9', surface: '#DFE1E5', border: '#D3D6DC', primary: '#4A5462',
    primarySoft: '#DADDE2', accent: '#6B7280', accentSoft: '#E1E3E8', accentText: '#3B424E', peach: '#D5D8DD',
    text: '#252A31', muted: '#4F5660', placeholder: '#969CA6', heroFrom: '#4A5462', heroTo: '#656C79',
    chartColors: ['#4A5462', '#7B8494', '#A3AAB6', '#5F6B7C', '#8F97A5', '#323A46'],
  },
} satisfies Record<string, Palette>;

/** Warna netral untuk layar sebelum masuk (pembuka, login, daftar, reset): navy dengan sentuhan hangat. Tidak bisa dipilih di Appearance. */
export const BRAND: Palette = {
  ...pink, bg: '#F7F5F2', surface: '#EFEBE6', border: '#E2DCD4', primary: '#22355C', primarySoft: '#E3E8F2',
  accent: '#9A520F', accentSoft: '#FBEBD8', accentText: '#8A4A0E', peach: '#FFDDBA', text: '#1F2738', muted: '#545B6C', placeholder: '#A9A8AE',
  heroFrom: '#16223F', heroTo: '#34487A', warning: '#EDA63F', personA: '#B4472F', personASoft: '#FBE3DD', personB: '#2F66B0', personBSoft: '#DCEAFD',
};

export type ThemeName = keyof typeof THEMES;
export const THEME_LABELS: Record<ThemeName, string> = { pink: 'Pink', blue: 'Blue', light: 'Light', dark: 'Dark', grey: 'Grey' };

/** Warna kategori sama di semua tema. */
export const CATEGORY_COLORS = {
  food_beverage: '#E8833A', transportation: '#3B82C4', shopping: '#8B5CF6',
  entertainment: '#0F9D8A', others: '#6B7280', dating: '#D6447A',
} as const;
/** Warna lembut untuk latar ikon (opacity 14%). */
export const tint = (hex: string) => `${hex}24`;

/** Tema pilihan pengguna. Akun lama tanpa pilihan: biru untuk laki-laki, selain itu pink. */
export function themeFor(meta: { theme?: string; gender?: string } | undefined): ThemeName {
  if (meta?.theme && meta.theme in THEMES) return meta.theme as ThemeName;
  return meta?.gender === 'male' ? 'blue' : 'pink';
}

// Objek warna diisi ulang saat tema berganti, lalu layar dipasang ulang.
export const C: Palette = { ...pink };
