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
export type Pending = { stage: 'amount' | 'confirm'; draft: Partial<Draft> };
export type Deps = {
  now: () => Date;
  coupled: boolean;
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
export const HELP = 'Tell me what you spent, e.g. "coffee 25k" or "bensin 50rb". You can also send a receipt photo or a voice note. Ask "today" to see your total.';

export async function handleMessage(msg: Incoming, deps: Deps): Promise<string> {
  const text = msg.text?.trim() ?? '';
  const pending = deps.pending.current;
  if (pending && msg.kind === 'text') {
    if (/^(no|cancel|batal|tidak|gak)$/i.test(text)) {
      deps.pending.current = null;
      return 'Okay, nothing was saved.';
    }
    if (pending.stage === 'confirm' && /^(y|yes|ya+|iya+|ok|oke|sip|boleh)[.!]*$/i.test(text)) {
      const draft = pending.draft as Draft;
      // Disetujui setelah diberi tahu belum punya pasangan: simpan sebagai personal.
      const reply = await commit(deps.coupled ? draft : { ...draft, type: 'personal' });
      deps.pending.current = null;
      return reply;
    }
    if (pending.stage === 'amount') {
      // "50 rb aja" tetap dibaca 50rb
      const reply = text.toLowerCase()
        .replace(/\s*\b(aja|saja|deh|ya|dong)\b/g, '')
        .replace(/(\d)\s+(k|rb|ribu|jt|juta)\b/, '$1$2').trim();
      const amount = parseAmount(reply);
      if (amount !== null && amount >= 500) {
        deps.pending.current = null;
        return consider({ ...pending.draft, amount } as Draft);
      }
      // Masih angka yang meragukan: simpan draf dan tanya lagi.
      if (/^(rp\.?\s*)?\d[\d.,]*(\s*[a-z]+)?$/.test(reply))
        return `"${text}" is unclear. Reply like 50k or 50000, or "cancel".`;
    }
  }
  deps.pending.current = null; // pesan baru menggantikan draf lama

  if (msg.kind === 'text') {
    const parsed = parseExpenseText(text);
    if (parsed.kind === 'query') {
      const t = await deps.spent(parsed.range);
      return `${parsed.range === 'today' ? 'Today' : 'This month'} you spent ${formatRupiah(t.personal + t.dating)} (personal ${formatRupiah(t.personal)}, dating ${formatRupiah(t.dating)}).`;
    }
    if (parsed.kind === 'expense') return consider(parsed.draft);
    if (parsed.kind === 'need_amount') return askAmount(parsed.draft);
  }

  const r = await deps.ai(msg);
  if (!r.is_expense) return msg.kind === 'image' ? "I couldn't read that receipt. Try a clearer photo." : HELP;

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
      return confirm(draft, `I read ${base.name}, total ${formatRupiah(total)}, but the items don't add up. Save it? Reply yes or no.`);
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
    return `How much was "${draft.name}"? Reply like 50k, or "cancel".`;
  }
  function confirm(draft: Draft, question: string) {
    deps.pending.current = { stage: 'confirm', draft };
    return question;
  }
  async function consider(draft: Draft, extra = ''): Promise<string> {
    if (draft.type === 'dating' && !deps.coupled) return confirm(draft, "You haven't connected a partner. Save it as Personal? Reply yes or no.");
    if (await deps.hasRecent(draft.name, draft.amount)) {
      return confirm(draft, `You just saved "${draft.name}" ${formatRupiah(draft.amount)}. Save it again? Reply yes or no.`);
    }
    return (await commit(draft)) + extra;
  }
  async function commit(draft: Draft) {
    await deps.save(draft, msg.id);
    return `Saved ✓ ${draft.name} ${formatRupiah(draft.amount)} · ${CATEGORY[draft.category]} · ${draft.type === 'dating' ? 'Dating' : 'Personal'}`;
  }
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
