import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleMessage, type AiResult, type Deps, type Incoming } from '../src/lib/bot/handler.ts';
import { parseExpenseText, type Draft } from '../src/lib/bot/parser.ts';

test('parser', () => {
  const p = parseExpenseText('Pengeluaran bensin 50k');
  assert.deepEqual(p.kind === 'expense' && [p.draft.name, p.draft.amount, p.draft.category], ['bensin', 50000, 'transportation']);
  const e = parseExpenseText('coffee yesterday 25k');
  assert.deepEqual(e.kind === 'expense' && [e.draft.name, e.draft.daysAgo], ['coffee', 1]);
  assert.equal(parseExpenseText('bensin 50').kind, 'need_amount');
  assert.equal(parseExpenseText('how much today?').kind, 'query');
  assert.equal(parseExpenseText('pengeluaran hari ini berapa').kind, 'unsure');
  assert.equal(parseExpenseText('berapa pengeluaran hari ini').kind, 'query');
  assert.equal(parseExpenseText("don't save coffee 25k").kind, 'unsure');
});

function fake(ai: AiResult = { is_expense: false }, coupled = true) {
  const saved: Draft[] = [];
  let recent = false;
  const deps: Deps = {
    now: () => new Date('2026-12-29T10:00:00+07:00'), coupled, pending: { current: null },
    hasRecent: async () => recent,
    save: async (d) => { saved.push(d); },
    spent: async () => ({ personal: 1000, dating: 2000 }),
    ai: async () => ai,
  };
  const send = (text: string, extra: Partial<Incoming> = {}) => handleMessage({ id: 'x', kind: 'text', text, ...extra }, deps);
  return { saved, send, setRecent: (v: boolean) => { recent = v; } };
}

test('teks, pertanyaan, dan nominal kurang jelas', async () => {
  const f = fake();
  assert.match(await f.send('dinner 100k'), /Saved ✓ dinner Rp100\.000/);
  assert.match(await f.send('today'), /Rp3\.000/);
  await f.send('bensin 50');
  assert.equal(f.saved.length, 1);
  await f.send('50rb');
  assert.equal(f.saved[1].amount, 50000);
});

test('duplikat dan tanpa pasangan minta konfirmasi', async () => {
  const f = fake();
  f.setRecent(true);
  await f.send('bensin 50rb');
  await f.send('no');
  assert.equal(f.saved.length, 0);
  const solo = fake(undefined, false);
  await solo.send('dinner dating 100rb');
  assert.equal(solo.saved.length, 0);
  await solo.send('yes');
  assert.equal(solo.saved[0].type, 'personal');
});

test('suara: nominal karangan AI ditolak, struk diperiksa', async () => {
  const lie = fake({ is_expense: true, name: 'makan', amount: 75000, amount_text: '75rb', transcript: 'tadi makan' });
  assert.match(await lie.send('', { kind: 'audio' }), /How much/);
  const ok = fake({ is_expense: true, name: 'makan', type: 'dating', amount: 100000, amount_text: '100 ribu', transcript: 'makan sama pacar 100 ribu' });
  await ok.send('', { kind: 'audio' });
  assert.equal(ok.saved[0].amount, 100000);
  const bad = fake({ is_expense: true, name: 'Cafe', items: [{ name: 'Kopi', price: 20000 }], total: 90000 });
  await bad.send('', { kind: 'image' });
  assert.equal(bad.saved.length, 0);
  await bad.send('yes');
  assert.equal(bad.saved[0].amount, 90000);
});

test('balasan nominal dengan kata tambahan tidak tersimpan sebagai nama', async () => {
  const f = fake();
  await f.send('bensin');
  assert.match(await f.send('50 aja'), /Not clear/);
  assert.equal(f.saved.length, 0);
  await f.send('50rb');
  assert.deepEqual([f.saved[0].name, f.saved[0].amount], ['bensin', 50000]);
  await f.send('parkir');
  await f.send('5 rb aja');
  assert.deepEqual([f.saved[1].name, f.saved[1].amount], ['parkir', 5000]);
});

test('variasi jawaban setuju', async () => {
  for (const yes of ['y', 'yaa', 'iyaa!', 'ok.', 'sip', 'boleh']) {
    const f = fake();
    f.setRecent(true);
    await f.send('bensin 50rb');
    await f.send(yes);
    assert.equal(f.saved.length, 1, yes);
  }
});

test('grab food termasuk makanan', () => {
  const food = parseExpenseText('grab food 40k');
  assert.equal(food.kind === 'expense' && food.draft.category, 'food_beverage');
  const ride = parseExpenseText('grab 20k');
  assert.equal(ride.kind === 'expense' && ride.draft.category, 'transportation');
});
