// Logika murni halaman Places, supaya bisa diuji.
export type PlaceCategory = { id: string; name: string; position: number };
export type Place = { id: string; category_id: string; name: string; rating: number | null; position: number; created_at: string };
export type Status = 'all' | 'visited' | 'new';

/** Punya rating = sudah dikunjungi. */
export function filterPlaces(list: Place[], f: { category: string | null; status: Status; search: string; topRated: boolean }): Place[] {
  const text = f.search.trim().toLowerCase();
  const shown = list.filter((p) =>
    (!f.category || p.category_id === f.category) &&
    (f.status === 'all' || (f.status === 'visited') === (p.rating !== null)) &&
    (!text || p.name.toLowerCase().includes(text)));
  const order = (a: Place, b: Place) => a.position - b.position || a.created_at.localeCompare(b.created_at) || a.name.localeCompare(b.name);
  return shown.sort(f.topRated ? (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || order(a, b) : order);
}

export const ratingText = (n: number) => String(Math.round(n * 10) / 10);

/** Gabungkan angka bulat dan angka di belakang koma; 10 tidak boleh berkoma. */
export const combineRating = (whole: number, tenth: number) => (whole >= 10 ? 10 : Math.round(whole * 10 + tenth) / 10);
