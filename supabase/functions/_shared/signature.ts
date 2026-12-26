/** Memastikan webhook benar dari Meta: HMAC-SHA256 isi request memakai App Secret. */
export async function validSignature(body: string, header: string | null, secret: string): Promise<boolean> {
  const hex = header?.startsWith('sha256=') ? header.slice(7) : '';
  if (!secret || !/^[0-9a-f]{64}$/i.test(hex)) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const sig = new Uint8Array(hex.match(/../g)!.map((b) => parseInt(b, 16)));
  return crypto.subtle.verify('HMAC', key, sig, enc.encode(body));
}
