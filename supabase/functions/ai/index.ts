// Perantara ke Gemini agar API key tidak pernah ada di APK. Hanya untuk pengguna yang login.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { askGemini } from '../_shared/gemini.ts';

const env = (k: string) => Deno.env.get(k) ?? '';
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  const token = req.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return reply({ error: 'unauthorized' }, 401);
  if (!env('GEMINI_API_KEY')) return reply({ error: 'AI_NOT_CONFIGURED' });

  const body = await req.text();
  if (body.length > 8_000_000) return reply({ error: 'TOO_LARGE' });
  try {
    const { text, media } = JSON.parse(body);
    const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    return reply({ result: await askGemini(env('GEMINI_API_KEY'), env('GEMINI_MODEL') || 'gemini-3.5-flash-lite', { text, media, today }) });
  } catch (e) {
    console.error(e);
    return reply({ error: 'AI_FAILED' });
  }
});
