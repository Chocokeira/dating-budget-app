import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactAmount, formatRupiah, parseAmount } from '../src/lib/money.ts';

test('format rupiah', () => {
  assert.equal(formatRupiah(0), 'Rp0');
  assert.equal(formatRupiah(650000), 'Rp650.000');
  assert.equal(formatRupiah(-20000), '-Rp20.000');
});

test('nominal yang dipahami', () => {
  for (const s of ['50k', '50rb', '50 ribu', '50.000', '50000', 'Rp50.000', 'rp 50rb']) {
    assert.equal(parseAmount(s), 50000, s);
  }
  assert.equal(parseAmount('1,5jt'), 1500000);
  assert.equal(parseAmount('2 juta'), 2000000);
});

test('nominal yang meragukan ditolak', () => {
  for (const s of ['', '0', 'lima puluh', '50,000', '1.500rb', '50.00', '-5000', '50k lebih']) {
    assert.equal(parseAmount(s), null, s);
  }
});

test('nominal ringkas kalender', () => {
  assert.equal(compactAmount(500), '500');
  assert.equal(compactAmount(50000), '50k');
  assert.equal(compactAmount(999999), '1M');
  assert.equal(compactAmount(1250000), '1.3M');
});
