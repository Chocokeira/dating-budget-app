import { createClient } from 'npm:@supabase/supabase-js@2';
import { askGemini } from '../_shared/gemini.ts';
import { handleMessage, type Deps, type Incoming } from '../_shared/handler.ts';
import { validSignature } from '../_shared/signature.ts';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };
const env = (k: string) => Deno.env.get(k) ?? '';
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const graph = () => `https://graph.facebook.com/${env('GRAPH_VERSION') || 'v27.0'}`;
const auth = () => ({ Authorization: `Bearer ${env('WHATSAPP_TOKEN')}` });

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

const deps: Deps = {
  now: () => new Date(),
  link: async (phone, code) => check(await db.rpc('link_whatsapp', { p_phone: phone, p_code: code })),
  async findUser(phone) {
    const link = check(await db.from('whatsapp_links').select('user_id').eq('phone', phone).maybeSingle());
    if (!link) return null;
    const member = check(await db.from('couple_members').select('couple_id').eq('user_id', link.user_id).maybeSingle());
    return { id: link.user_id, coupleId: member?.couple_id ?? null };
  },
  async getPending(phone) {
    const row = check(await db.from('whatsapp_drafts').select('draft').eq('phone', phone).gt('expires_at', new Date().toISOString()).maybeSingle());
    return row?.draft ?? null;
  },
  async setPending(phone, p) {
    check(p
      ? await db.from('whatsapp_drafts').upsert({ phone, draft: p, expires_at: new Date(Date.now() + 10 * 60000).toISOString() })
      : await db.from('whatsapp_drafts').delete().eq('phone', phone));
  },
  async hasRecent(userId, name, amount) {
    const rows = check(await db.from('expenses').select('name').eq('created_by', userId).eq('amount', amount)
      .gt('created_at', new Date(Date.now() - 3 * 60000).toISOString()));
    return (rows ?? []).some((r) => r.name.toLowerCase() === name.toLowerCase());
  },
  async save(user, draft, waId) {
    const dating = draft.type === 'dating';
    const { error } = await db.from('expenses').insert({
      created_by: user.id, paid_by: user.id, couple_id: dating ? user.coupleId : null, type: draft.type,
      name: draft.name, amount: draft.amount, category: draft.category, spent_at: draft.spentAt ?? new Date().toISOString(),
      source: 'whatsapp', wa_message_id: waId,
    });
    if (error?.code === '23505') return 'duplicate';
    if (error) throw new Error(error.message);
    return 'saved';
  },
  balance: async (coupleId) => check(await db.from('wallet_balances').select('balance').eq('couple_id', coupleId).single())!.balance,
  async media(id) {
    const info = await (await fetch(`${graph()}/${id}`, { headers: auth() })).json();
    if (!info.url || info.file_size > 8_000_000) throw new Error('media tidak tersedia atau terlalu besar');
    const file = await fetch(info.url, { headers: auth() });
    if (!file.ok) throw new Error(`unduh media ${file.status}`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { base64: btoa(bin), mime: String(info.mime_type).split(';')[0] };
  },
  ai: (input) => askGemini(env('GEMINI_API_KEY'), env('GEMINI_MODEL') || 'gemini-3.5-flash-lite', input),
  async reply(to, text) {
    const res = await fetch(`${graph()}/${env('WHATSAPP_PHONE_NUMBER_ID')}/messages`, {
      method: 'POST',
      headers: { ...auth(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: text } }),
    });
    if (!res.ok) console.error('kirim WA gagal', res.status, (await res.text()).slice(0, 300));
  },
};

async function process(msg: Incoming) {
  // Meta bisa mengirim ulang webhook yang sama: primary key menolak yang kedua.
  const { error } = await db.from('whatsapp_inbox').insert({ wa_message_id: msg.id, phone: msg.from, payload: { type: msg.type } });
  if (error) {
    if (error.code !== '23505') console.error(error.message);
    return;
  }
  let status = 'processed';
  try {
    await handleMessage(msg, deps);
  } catch (e) {
    status = 'failed';
    console.error(e);
    await deps.reply(msg.from, 'Maaf, ada gangguan. Cek aplikasi dulu, lalu kirim ulang jika belum tercatat.');
  }
  await db.from('whatsapp_inbox').update({ status }).eq('wa_message_id', msg.id);
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === 'GET') {
    const ok = env('WHATSAPP_VERIFY_TOKEN') !== '' && url.searchParams.get('hub.verify_token') === env('WHATSAPP_VERIFY_TOKEN');
    return new Response(ok ? url.searchParams.get('hub.challenge') : 'forbidden', { status: ok ? 200 : 403 });
  }
  const body = await req.text();
  if (!(await validSignature(body, req.headers.get('x-hub-signature-256'), env('WHATSAPP_APP_SECRET')))) {
    return new Response('invalid signature', { status: 401 });
  }
  const messages: Incoming[] = [];
  for (const entry of JSON.parse(body).entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const m of change.value?.messages ?? []) {
        const type = ['text', 'image', 'audio'].includes(m.type) ? m.type : 'other';
        messages.push({ id: m.id, from: m.from, type, text: m.text?.body ?? m.image?.caption, mediaId: m.image?.id ?? m.audio?.id });
      }
    }
  }
  // Jawab Meta secepatnya, proses di latar belakang.
  EdgeRuntime.waitUntil((async () => { for (const m of messages) await process(m); })());
  return new Response('ok');
});
