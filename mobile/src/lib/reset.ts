// Membaca link reset password: datingbudget://reset#access_token=...&refresh_token=...&type=recovery
export type ResetLink = { access: string; refresh: string } | { error: string };

export function parseResetLink(url: string): ResetLink | null {
  const found = url.match(/^datingbudget:\/\/reset\/?[?#](.*)$/);
  if (!found) return null;
  const values = new Map(found[1].replace(/#/g, '&').split('&').map((pair) => {
    const [k, ...v] = pair.split('=');
    return [k, decodeURIComponent(v.join('=').replace(/\+/g, ' '))] as const;
  }));
  const access = values.get('access_token');
  const refresh = values.get('refresh_token');
  if (access && refresh && values.get('type') === 'recovery') return { access, refresh };
  return { error: values.get('error_description') ?? 'That reset link is not valid.' };
}
