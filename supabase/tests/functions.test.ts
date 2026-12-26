import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseExpenseText } from '../functions/_shared/parser.ts';
import { validSignature } from '../functions/_shared/signature.ts';
import { handleMessage, type AiResult, type Deps, type Pending, type Incoming } from '../functions/_shared/handler.ts';

test('money.ts server sama dengan aplikasi', () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
  assert.equal(read('../functions/_shared/money.ts'), read('../../mobile/src/lib/money.ts'));
});

test('parser pesan sederhana', () => {
  const p = parseExpenseText('Pengeluaran bensin 50k');
  assert.equal(p.kind, 'expense');
  assert.deepEqual(p.kind === 'expense' && [p.draft.name, p.draft.amount, p.draft.category, p.draft.type], ['bensin', 50000, 'transportation', 'personal']);
  const d = parseExpenseText('dinner dating 100 ribu');
  assert.equal(d.kind === 'expense' && d.draft.type, 'dating');
  assert.equal(parseExpenseText('bensin 50').kind, 'need_amount');
  assert.equal(parseExpenseText('bensin').kind, 'need_amount');
  for (const s of ['halo', 'sisa saldo berapa?', 'jangan catat bensin 50k', 'makan 2 porsi 50rb']) {
    assert.equal(parseExpenseText(s).kind, 'unsure', s);
  }
});

test('tanda tangan webhook', async () => {
  const sig = 'sha256=' + createHmac('sha256', 'rahasia').update('{"a":1}').digest('hex');
  assert.equal(await validSignature('{"a":1}', sig, 'rahasia'), true);
  assert.equal(await validSignature('{"a":2}', sig, 'rahasia'), false);
  assert.equal(await validSignature('{"a":1}', null, 'rahasia'), false);
});

function fake(ai: AiResult = { is_expense: false }, coupleId: string | null = 'c1') {
  const saved: { name: string; amount: number; type: string }[] = [];
  const replies: string[] = [];
  let pending: Pending | null = null;
  let recent = false;
  const deps: Deps = {
    now: () => new Date('2026-12-27T10:00:00+07:00'),
    link: async (_p, code) => (code === 'ABCD1234' ? 'Ana' : null),
    findUser: async (phone) => (phone === '62' ? { id: 'u1', coupleId } : null),
    getPending: async () => pending,
    setPending: async (_p, v) => { pending = v; },
    hasRecent: async () => recent,
    save: async (_u, draft) => { saved.push(draft); return 'saved'; },
    balance: async () => 650000,
    media: async () => ({ base64: '', mime: 'audio/ogg' }),
    ai: async () => ai,
    reply: async (_to, t) => { replies.push(t); },
  };
  const send = (text: string, extra: Partial<Incoming> = {}) => handleMessage({ id: 'w', from: '62', type: 'text', text, ...extra }, deps);
  return { saved, replies, send, setRecent: (v: boolean) => { recent = v; } };
}

test('teks langsung tersimpan', async () => {
  const f = fake();
  await f.send('Pengeluaran bensin 50k');
  assert.equal(f.saved[0].amount, 50000);
  assert.match(f.replies[0], /Rp50\.000 berhasil disimpan ke kategori Transportasi/);
});

test('nominal kurang jelas ditanyakan dulu', async () => {
  const f = fake();
  await f.send('bensin 50');
  assert.equal(f.saved.length, 0);
  await f.send('50rb');
  assert.equal(f.saved[0].amount, 50000);
});

test('voice note dating', async () => {
  const f = fake({ is_expense: true, name: 'makan', category: 'food_beverage', type: 'dating', amount: 100000, amount_text: '100 ribu', transcript: 'tadi makan sama pacar 100 ribu' });
  await f.send('', { type: 'audio', mediaId: 'm' });
  assert.deepEqual([f.saved[0].amount, f.saved[0].type], [100000, 'dating']);
  assert.match(f.replies[0], /Sisa Dating Wallet Rp650\.000/);
});

test('nominal karangan AI ditolak', async () => {
  const f = fake({ is_expense: true, name: 'makan', amount: 75000, amount_text: '75rb', transcript: 'tadi makan' });
  await f.send('', { type: 'audio', mediaId: 'm' });
  assert.equal(f.saved.length, 0);
  assert.match(f.replies[0], /Berapa nominal/);
});

test('struk cocok disimpan, tidak cocok dikonfirmasi', async () => {
  const good = fake({ is_expense: true, name: 'Kafe', items: [{ name: 'Kopi', price: 20000 }], tax: 2000, total: 22000 });
  await good.send('', { type: 'image', mediaId: 'm' });
  assert.equal(good.saved.length, 1);
  const bad = fake({ is_expense: true, name: 'Kafe', items: [{ name: 'Kopi', price: 20000 }], total: 90000 });
  await bad.send('', { type: 'image', mediaId: 'm' });
  assert.equal(bad.saved.length, 0);
  await bad.send('YA');
  assert.equal(bad.saved[0].amount, 90000);
});

test('duplikat, tanpa pasangan, dan nomor tak dikenal', async () => {
  const f = fake();
  f.setRecent(true);
  await f.send('bensin 50rb');
  assert.equal(f.saved.length, 0);
  await f.send('batal');
  assert.equal(f.saved.length, 0);
  const solo = fake({ is_expense: false }, null);
  await solo.send('dinner dating 100rb');
  assert.equal(solo.saved.length, 0);
  await solo.send('ya');
  assert.equal(solo.saved[0].type, 'personal');
  const other = fake();
  await other.send('bensin 50rb', { from: '99' });
  assert.equal(other.saved.length, 0);
});
