// Link https biasa yang meneruskan ke aplikasi (WhatsApp tidak membuat skema khusus bisa diklik).
Deno.serve((req) => {
  const code = new URL(req.url).searchParams.get('code') ?? '';
  if (!/^[A-Za-z0-9]{8}$/.test(code)) return new Response('Kode undangan tidak valid.', { status: 400 });
  return new Response(null, { status: 302, headers: { Location: `datingbudget://join?code=${code.toUpperCase()}` } });
});
