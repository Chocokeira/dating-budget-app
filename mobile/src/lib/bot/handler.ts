// Alur percakapan chatbot. Semua akses luar lewat "Deps" agar bisa diuji.
import { formatRupiah, parseAmount } from '../money.ts';
import { parseExpenseText, type Draft } from './parser.ts';

export type Media = { base64: string; mime: string };
export type Incoming = { id: string; text?: string; media?: Media; kind: 'text' | 'image' | 'audio' };
export type AiResult = {
  is_expense: boolean; name?: string; amount?: number | null; amount_text?: string | null;
  category?: string; type?: string; date?: string | null; transcript?: string | null;
  items?: { name: string; price: number }[]; tax?: number; service?: number; discount?: number; total?: number | null;
};
export type Pending = { stage: 'amount' | 'confirm' | 'payer'; draft: Partial<Draft>; extra?: string };
export type Deps = {
  now: () => Date;
  coupled: boolean;
  /** Diisi jika pasangan sudah terhubung: catatan Dating ditanya siapa yang bayar. */
  partner?: { me: string; name: string };
  pending: { current: Pending | null };
  hasRecent(name: string, amount: number): Promise<boolean>;
  save(draft: Draft, requestId: string): Promise<void>;
  spent(range: 'today' | 'month'): Promise<{ personal: number; dating: number }>;
  ai(input: Incoming): Promise<AiResult>;
};

const CATEGORY: Record<string, string> = {
  food_beverage: 'Food & Beverage', transportation: 'Transportation', shopping: 'Shopping',
  entertainment: 'Entertainment', dating: 'Dating', others: 'Others',
};
export const HELP = 'Type what you spent, like "coffee 25k".';

// Jawaban singkat sehari-hari. "Tidak" diperiksa lebih dulu ("ya udah gak usah" = tidak).
const TAIL = '( (deh|aja|dong|kak|sih|ya|kok|usah|jadi))*';
const NO = new RegExp(`^((ya ?udah|yaudah) )?(n|no|nope|cancel|batal|batalin|skip|jangan|tidak|tdk|gak|ga|g|nggak|ngga|enggak|engga|(gak|ga|nggak|ngga|enggak|tidak) ?(usah|jadi|dulu)|gausah|gajadi)${TAIL}$`);
const YES = new RegExp(`^(y|yes|ya+|iya+|yoi|ok|oke|okay|sip|siap|boleh|gas|lanjut|simpan|save|udah|ya ?udah|yaudah)( (deh|aja|dong|kak|sih|ya|simpan|lanjut|boleh))*$`);
const plain = (t: string) => t.toLowerCase().replace(/[.,!?]+/g, ' ').replace(/\s+/g, ' ').trim();

const METHOD: Record<string, string> = {
  cash: 'cash', tunai: 'cash', qris: 'qris', gopay: 'e_wallet', ovo: 'e_wallet', dana: 'e_wallet', shopeepay: 'e_wallet',
  transfer: 'bank_transfer', tf: 'bank_transfer', debit: 'debit_card', kredit: 'credit_card',
};
const FILLER = /^(aja|saja|deh|ya|yah|dong|kak|kk|bang|mas|mbak|sih|nih|kok|pake|pakai|via|bayar|harganya|totalnya|itu|rp)$/;

/** "50 ribu ya kak" atau "50rb cash": ambil nominal dan cara bayar, sisanya diabaikan. */
function amountReply(text: string): { word: string; method?: string } | null {
  const joined = text.toLowerCase().replace(/(\d)\s+(k|rb|ribu|jt|juta)\b/g, '$1$2').replace(/\brp\.?\s*(\d)/g, '$1');
  const words = joined.split(/\s+/).map((w) => w.replace(/[.,!?]+$/, '')).filter(Boolean);
  const method = words.map((w) => METHOD[w]).find(Boolean);
  const rest = words.filter((w) => !METHOD[w] && !FILLER.test(w));
  return rest.length === 1 && /^\d/.test(rest[0]) ? { word: rest[0], method } : null;
}

export async function handleMessage(msg: Incoming, deps: Deps): Promise<string> {
  const text = msg.text?.trim() ?? '';
  const pending = deps.pending.current;
  if (pending && msg.kind === 'text') {
    const said = plain(text);
    if (NO.test(said)) {
      deps.pending.current = null;
      return 'Canceled.';
    }
    if (pending.stage === 'confirm' && YES.test(said)) {
      const draft = pending.draft as Draft;
      deps.pending.current = null;
      // Disetujui setelah diberi tahu belum punya pasangan: simpan sebagai personal.
      return finish(deps.coupled ? draft : { ...draft, type: 'personal' });
    }
    if (pending.stage === 'amount') {
      const reply = amountReply(text);
      if (reply) {
        const amount = parseAmount(reply.word);
        // Masih angka yang meragukan: simpan draf dan tanya lagi.
        if (amount === null || amount < 500) return 'Not clear. Try 50k or 50000.';
        deps.pending.current = null;
        return consider({ ...pending.draft, amount, ...(reply.method ? { method: reply.method } : {}) } as Draft);
      }
    }
    if (pending.stage === 'payer' && deps.partner) {
      const who = payer(said, deps.partner);
      if (who) {
        deps.pending.current = null;
        return (await commit({ ...pending.draft, paidBy: who } as Draft)) + (pending.extra ?? '');
      }
      // Bukan catatan baru: tanyakan lagi supaya drafnya tidak hilang.
      if (parseExpenseText(text).kind === 'unsure') return 'Who paid?';
    }
  }
  deps.pending.current = null; // pesan baru menggantikan draf lama

  if (msg.kind === 'text') {
    const parsed = parseExpenseText(text);
    if (parsed.kind === 'query') {
      const t = await deps.spent(parsed.range);
      return `${parsed.range === 'today' ? 'Today' : 'This month'}: ${formatRupiah(t.personal + t.dating)}\nPersonal ${formatRupiah(t.personal)} · Dating ${formatRupiah(t.dating)}`;
    }
    if (parsed.kind === 'expense') return consider(parsed.draft);
    if (parsed.kind === 'need_amount') return askAmount(parsed.draft);
  }

  const r = await deps.ai(msg);
  if (!r.is_expense) return msg.kind === 'image' ? "Can't read it. Try a clearer photo." : HELP;

  const base = {
    name: (r.name ?? 'Expense').slice(0, 120),
    category: r.category && r.category in CATEGORY ? r.category : 'others',
    type: r.type === 'dating' ? 'dating' as const : 'personal' as const,
    date: validDate(r.date, deps.now()),
  };

  if (msg.kind === 'image') {
    const total = r.total;
    if (!isAmount(total)) return askAmount(base);
    const draft = { ...base, amount: total };
    const items = r.items ?? [];
    const computed = items.reduce((a, i) => a + i.price, 0) + (r.tax ?? 0) + (r.service ?? 0) - (r.discount ?? 0);
    if (!items.length || Math.abs(computed - total) > total * 0.01) {
      return confirm(draft, `${base.name} ${formatRupiah(total)}, but items don't add up. Save?`);
    }
    return consider(draft, '\n' + items.slice(0, 8).map((i) => `• ${i.name}: ${formatRupiah(i.price)}`).join('\n'));
  }

  // Teks dan suara: nominal dari AI harus benar-benar ada di ucapan pengguna.
  const said = (msg.kind === 'text' ? text : r.transcript ?? '').toLowerCase();
  const quoted = r.amount_text?.trim().toLowerCase();
  if (!isAmount(r.amount) || !quoted || !said.includes(quoted) || parseAmount(quoted) !== r.amount) return askAmount(base);
  return consider({ ...base, amount: r.amount });

  function askAmount(draft: Partial<Draft>) {
    deps.pending.current = { stage: 'amount', draft };
    return `How much was "${draft.name}"?`;
  }
  function confirm(draft: Draft, question: string) {
    deps.pending.current = { stage: 'confirm', draft };
    return question;
  }
  async function consider(draft: Draft, extra = ''): Promise<string> {
    if (draft.type === 'dating' && !deps.coupled) return confirm(draft, 'No partner yet. Save as Personal?');
    if (await deps.hasRecent(draft.name, draft.amount)) {
      return confirm(draft, `Already saved "${draft.name}" ${formatRupiah(draft.amount)}. Save again?`);
    }
    return finish(draft, extra);
  }
  async function finish(draft: Draft, extra = ''): Promise<string> {
    if (draft.type === 'dating' && deps.partner && !draft.paidBy) {
      deps.pending.current = { stage: 'payer', draft, extra };
      return 'Who paid?';
    }
    return (await commit(draft)) + extra;
  }
  async function commit(draft: Draft) {
    await deps.save(draft, msg.id);
    return `Saved ✓ ${draft.name} ${formatRupiah(draft.amount)} · ${CATEGORY[draft.category]} · ${draft.type === 'dating' ? 'Dating' : 'Personal'}${draft.paidBy && deps.partner ? ` · paid by ${draft.paidBy === 'me' ? deps.partner.me : deps.partner.name}` : ''}`;
  }
}

function payer(said: string, names: { me: string; name: string }): 'me' | 'partner' | null {
  const who = said.replace(/( (yang|yg))?( (bayar|bayarin|paid))?( (aja|deh|dong|kak|sih|ya))*$/, '');
  if (who === names.me.toLowerCase() || /^(me|i|aku|saya|gue|gw)$/.test(who)) return 'me';
  if (who === names.name.toLowerCase() || /^(partner|dia|pasangan|pacar|ayang|sayang|doi)$/.test(who)) return 'partner';
  return null;
}

function isAmount(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 500;
}

/** Tanggal dipakai hanya jika masuk akal (tidak di masa depan, maksimal setahun lalu). */
function validDate(date: string | null | undefined, now: Date): string | undefined {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined;
  const t = new Date(`${date}T12:00:00+07:00`);
  const age = now.getTime() - t.getTime();
  return !Number.isNaN(age) && age > -86400000 && age < 366 * 86400000 ? t.toISOString() : undefined;
}
