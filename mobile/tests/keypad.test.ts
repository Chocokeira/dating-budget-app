import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayTitle, groupByDay, percentChange } from '../src/lib/dates.ts';
import { pressKey } from '../src/lib/keypad.ts';

test('keypad nominal', () => {
  assert.equal(pressKey(0, '000'), 0);
  assert.equal(pressKey(0, '5'), 5);
  assert.equal(pressKey(50, '000'), 50000);
  assert.equal(pressKey(50000, 'back'), 5000);
  assert.equal(pressKey(5, 'back'), 0);
  assert.equal(pressKey(9007199254740, '000'), 9007199254740000);
  assert.equal(pressKey(9007199254741, '000'), 9007199254741); // melewati batas aman: ditolak
});

test('pengelompokan per tanggal dan perbandingan periode', () => {
  const now = new Date(2026, 11, 31, 12);
  assert.equal(dayTitle(new Date(2026, 11, 31), now), 'Today');
  assert.equal(dayTitle(new Date(2026, 11, 30), now), 'Yesterday');
  assert.equal(dayTitle(new Date(2026, 11, 12), now), '12 Dec');
  assert.equal(dayTitle(new Date(2025, 0, 2), now), '2 Jan 2025');
  const at = (d: number, amount: number) => ({ spent_at: new Date(2026, 11, d, 9).toISOString(), amount });
  assert.deepEqual(groupByDay([at(31, 1), at(31, 2), at(12, 5)], now).map((g) => [g.title, g.total, g.data.length]), [['Today', 3, 2], ['12 Dec', 5, 1]]);
  assert.equal(percentChange(150, 100), 50);
  assert.equal(percentChange(10, 0), null);
});
