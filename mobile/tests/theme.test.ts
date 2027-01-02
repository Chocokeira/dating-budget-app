import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { BRAND, THEMES, themeFor, type Palette } from '../src/theme.ts';

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

// [warna teks, latar] yang dipakai di layar.
const PAIRS: [keyof Palette, keyof Palette][] = [
  ['text', 'bg'], ['text', 'card'], ['text', 'surface'], ['text', 'primarySoft'], ['text', 'accentSoft'], ['text', 'peach'],
  ['muted', 'bg'], ['muted', 'card'], ['muted', 'surface'], ['muted', 'accentSoft'], ['muted', 'primarySoft'],
  ['accentText', 'bg'], ['accentText', 'card'], ['accentText', 'accentSoft'],
  ['danger', 'bg'], ['danger', 'card'], ['danger', 'primarySoft'],
  ['onPrimary', 'primary'], ['onPrimary', 'heroFrom'], ['onPrimary', 'heroTo'],
  ['personA', 'card'], ['personB', 'card'], ['text', 'personASoft'], ['text', 'personBSoft'],
];

test('kontras teks minimal 4.5:1 di semua tema', () => {
  const low: string[] = [];
  for (const [name, theme] of Object.entries({ ...THEMES, brand: BRAND })) {
    for (const [fg, bg] of PAIRS) {
      const ratio = contrast(theme[fg] as string, theme[bg] as string);
      if (ratio < 4.5) low.push(`${name}: ${fg} on ${bg} = ${ratio.toFixed(2)}`);
    }
  }
  assert.deepEqual(low, []);
});

test('tema akun lama tetap memakai aturan lama', () => {
  assert.equal(themeFor({ gender: 'male' }), 'blue');
  assert.equal(themeFor({ gender: 'female' }), 'pink');
  assert.equal(themeFor({ gender: 'male', theme: 'grey' }), 'grey');
  assert.equal(themeFor(undefined), 'pink');
});

test('tidak ada warna hex di layar dan komponen', () => {
  for (const dir of ['src/screens', 'src/components']) {
    for (const file of readdirSync(dir)) {
      assert.doesNotMatch(readFileSync(`${dir}/${file}`, 'utf8'), /#[0-9A-Fa-f]{3,8}\b/, `${dir}/${file}`);
    }
  }
});
