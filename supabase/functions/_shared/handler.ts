// Alur percakapan WhatsApp. Semua akses luar lewat "Deps" agar bisa diuji.
import { formatRupiah, parseAmount } from './money.ts';
import { CATEGORY_LABEL, parseExpenseText, type Draft } from './parser.ts';

export type Incoming = { id: string; from: string; type: 'text' | 'image' | 'audio' | 'other'; text?: string; mediaId?: string };
export type Media = { base64: string; mime: string };
export type AiResult = {
  is_expense: boolean; name?: string; amount?: number | null; amount_text?: string | null;
  category?: string; type?: string; date?: string | null; transcript?: string | null;
  items?: { name: string; price: number }[]; tax?: number; service?: number; discount?: number; total?: number | null;
};
export type Pending = { stage: 'amount' | 'confirm'; draft: Partial<Draft>; source: string };
export type User = { id: string; coupleId: string | null };
export type Deps = {
  now: () => Date;
  link(phone: string, code: string): Promise<string | null>;
  findUser(phone: string): Promise<User | null>;
  getPending(phone: string): Promise<Pending | null>;
  setPending(phone: string, p: Pending | null): Promise<void>;
  hasRecent(userId: string, name: string, amount: number): Promise<boolean>;
  save(user: User, draft: Draft, waId: string): Promise<'saved' | 'duplicate'>;
  balance(coupleId: string): Promise<number>;
  media(id: string): Promise<Media>;
  ai(input: { text?: string; media?: Media; kind: 'text' | 'image' | 'audio' }): Promise<AiResult>;
  reply(to: string, text: string): Promise<void>;
};

const HELP = 'Kirim contoh "bensin 50rb", foto struk, atau voice note. Bot ini hanya untuk mencatat pengeluaran.';

export async function handleMessage(msg: Incoming, deps: Deps): Promise<void> {
  const say = (t: string) => deps.reply(msg.from, t);
  const text = msg.text?.trim() ?? '';

  const link = /^hubungkan\s+([a-z0-9]{8})$/i.exec(text);
  if (link) {
    const name = await deps.link(msg.from, link[1]);
    return say(name ? `Halo ${name}! Nomor kamu sudah terhubung. ${HELP}` : 'Kode salah atau kedaluwarsa. Buat kode baru di aplikasi.');
  }
  const user = await deps.findUser(msg.from);
  if (!user) return say('Nomor ini belum terhubung. Buka aplikasi > Profil > Hubungkan nomor WhatsApp.');
  if (msg.type === 'other') return say(HELP);

  const pending = await deps.getPending(msg.from);
  if (pending && msg.type === 'text') {
    if (/^(batal|tidak|gak|nggak)$/i.test(text)) {
      await deps.setPending(msg.from, null);
      return say('Oke, tidak disimpan.');
    }
    if (pending.stage === 'confirm' && /^(ya|iya|y|ok|oke)$/i.test(text)) {
      await deps.setPending(msg.from, null);
      const draft = pending.draft as Draft;
      // Disetujui setelah diberi tahu belum punya pasangan: simpan sebagai personal.
      return commit(user, user.coupleId ? draft : { ...draft, type: 'personal' });
    }
    if (pending.stage === 'amount') {
      const amount = parseAmount(text);
      if (amount !== null && amount >= 500) {
        await deps.setPending(msg.from, null);
        return consider(user, { ...pending.draft, amount } as Draft);
      }
    }
  }
  // Pesan baru menggantikan draf lama.
  if (pending) await deps.setPending(msg.from, null);

  if (msg.type === 'text') {
    const parsed = parseExpenseText(text);
    if (parsed.kind === 'expense') return consider(user, parsed.draft);
    if (parsed.kind === 'need_amount') return askAmount(parsed.draft);
  }

  const media = msg.mediaId ? await deps.media(msg.mediaId) : undefined;
  const kind = msg.type as 'text' | 'image' | 'audio';
  // Keterangan foto ikut dikirim, misalnya "dating".
  const r = await deps.ai({ kind, text: text || undefined, media });
  if (!r.is_expense) return say(kind === 'image' ? 'Struk tidak terbaca. Coba foto lebih jelas.' : HELP);

  const base = {
    name: (r.name ?? 'Pengeluaran').slice(0, 120),
    category: r.category && r.category in CATEGORY_LABEL ? r.category : 'others',
    type: r.type === 'dating' ? 'dating' as const : 'personal' as const,
    spentAt: validDate(r.date, deps.now()),
  };

  if (kind === 'image') {
    const total = r.total;
    if (!isAmount(total)) return askAmount(base);
    const draft = { ...base, amount: total };
    const items = r.items ?? [];
    const computed = items.reduce((a, i) => a + i.price, 0) + (r.tax ?? 0) + (r.service ?? 0) - (r.discount ?? 0);
    const valid = items.length > 0 && Math.abs(computed - total) <= total * 0.01;
    if (!valid) return confirm(draft, `Saya membaca ${base.name}, total ${formatRupiah(total)}, tapi rinciannya tidak bisa dicocokkan. Simpan? Balas YA atau BATAL.`);
    const list = items.slice(0, 8).map((i) => `- ${i.name}: ${formatRupiah(i.price)}`).join('\n');
    return consider(user, draft, `\n${list}`);
  }

  // Teks dan suara: nominal dari AI harus benar-benar ada di ucapan pengguna.
  const said = (kind === 'text' ? text : r.transcript ?? '').toLowerCase();
  const quoted = r.amount_text?.trim().toLowerCase();
  if (!isAmount(r.amount) || !quoted || !said.includes(quoted) || parseAmount(quoted) !== r.amount) return askAmount(base);
  return consider(user, { ...base, amount: r.amount });

  async function askAmount(draft: Partial<Draft>) {
    await deps.setPending(msg.from, { stage: 'amount', draft, source: msg.type });
    await say(`Berapa nominal untuk "${draft.name}"? Balas contohnya 50rb, atau BATAL.`);
  }
  async function confirm(draft: Draft, question: string) {
    await deps.setPending(msg.from, { stage: 'confirm', draft, source: msg.type });
    await say(question);
  }
  async function consider(u: User, draft: Draft, extra = '') {
    if (draft.type === 'dating' && !u.coupleId) {
      return confirm(draft, 'Akunmu belum terhubung dengan pasangan. Simpan sebagai Personal? Balas YA atau BATAL.');
    }
    if (await deps.hasRecent(u.id, draft.name, draft.amount)) {
      return confirm(draft, `Barusan sudah ada "${draft.name}" ${formatRupiah(draft.amount)}. Simpan lagi? Balas YA atau BATAL.`);
    }
    return commit(u, draft, extra);
  }
  async function commit(u: User, draft: Draft, extra = '') {
    if (await deps.save(u, draft, msg.id) === 'duplicate') return;
    let done = `Pengeluaran ${draft.name} sebesar ${formatRupiah(draft.amount)} berhasil disimpan ke kategori ${CATEGORY_LABEL[draft.category]} (${draft.type === 'dating' ? 'Dating' : 'Personal'}).`;
    if (draft.type === 'dating' && u.coupleId) done += ` Sisa Dating Wallet ${formatRupiah(await deps.balance(u.coupleId))}.`;
    await say(done + extra);
  }
}

function isAmount(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 500;
}

/** Tanggal struk dipakai hanya jika masuk akal (tidak di masa depan, maksimal setahun lalu). */
function validDate(date: string | null | undefined, now: Date): string | undefined {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined;
  const t = new Date(`${date}T12:00:00+07:00`);
  const age = now.getTime() - t.getTime();
  return !Number.isNaN(age) && age > -86400000 && age < 366 * 86400000 ? t.toISOString() : undefined;
}
