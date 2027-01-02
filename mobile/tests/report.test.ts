import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byCategory, periodRange, trendBuckets, within } from '../src/lib/report.ts';

const now = new Date(2026, 11, 27, 10); // Minggu 27 Des 2026

test('rentang periode', () => {
  const week = periodRange('week', 0, now);
  assert.equal(week.start.getDate(), 21);
  assert.equal(week.end.getDate(), 28);
  assert.equal(periodRange('month', 1, now).start.getFullYear(), 2027);
  assert.equal(periodRange('day', -1, now).start.getDate(), 26);
});

test('bucket tren', () => {
  assert.equal(trendBuckets('day', periodRange('day', 0, now), now).length, 7);
  assert.equal(trendBuckets('week', periodRange('week', 0, now), now).length, 7);
  assert.equal(trendBuckets('month', periodRange('month', 0, now), now).length, 27); // berhenti di hari ini
  assert.equal(trendBuckets('month', periodRange('month', -1, now), now).length, 30);
  assert.equal(trendBuckets('month', periodRange('month', 1, now), now).length, 0);
  assert.equal(trendBuckets('year', periodRange('year', 0, now), now).length, 12);
});

test('total per kategori dan filter tanggal', () => {
  const items = [
    { amount: 10, category: 'a', type: 'dating', spent_at: new Date(2026, 11, 27, 1).toISOString() },
    { amount: 30, category: 'b', type: 'dating', spent_at: new Date(2026, 11, 26, 23).toISOString() },
    { amount: 5, category: 'a', type: 'personal', spent_at: new Date(2026, 11, 27, 9).toISOString() },
  ];
  assert.deepEqual(byCategory(items), [{ category: 'b', total: 30 }, { category: 'a', total: 15 }]);
  const r = periodRange('day', 0, now);
  assert.equal(within(items, r.start, r.end).length, 2);
});
