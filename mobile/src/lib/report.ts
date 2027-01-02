// Logika murni laporan (tanpa React), supaya bisa diuji.
export type Period = 'day' | 'week' | 'month' | 'year';
export type Item = { amount: number; spent_at: string; category: string; type: string };
export type Range = { start: Date; end: Date; label: string };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (d: Date, plus = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus);
const short = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;

/** Rentang periode; offset 0 = sekarang, -1 = sebelumnya. Minggu dimulai hari Senin. */
export function periodRange(period: Period, offset: number, now = new Date()): Range {
  if (period === 'day') {
    const start = day(now, offset);
    return { start, end: day(start, 1), label: `${short(start)} ${start.getFullYear()}` };
  }
  if (period === 'week') {
    const start = day(now, -((now.getDay() + 6) % 7) + offset * 7);
    return { start, end: day(start, 7), label: `${short(start)} - ${short(day(start, 6))} ${day(start, 6).getFullYear()}` };
  }
  if (period === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    return { start, end: new Date(start.getFullYear(), start.getMonth() + 1, 1), label: `${MONTHS[start.getMonth()]} ${start.getFullYear()}` };
  }
  const start = new Date(now.getFullYear() + offset, 0, 1);
  return { start, end: new Date(start.getFullYear() + 1, 0, 1), label: String(start.getFullYear()) };
}

/** Titik-titik grafik tren. Harian memakai 7 hari terakhir agar ada trennya. */
export function trendBuckets(period: Period, range: Range, now = new Date()): { label: string; start: Date; end: Date }[] {
  // Grafik berhenti di hari ini: titik masa depan tidak digambar.
  if (period === 'year') {
    return MONTHS.map((label, i) => ({ label, start: new Date(range.start.getFullYear(), i, 1), end: new Date(range.start.getFullYear(), i + 1, 1) }))
      .filter((b) => b.start <= now);
  }
  const first = period === 'day' ? day(range.start, -6) : range.start;
  const out: { label: string; start: Date; end: Date }[] = [];
  for (let d = first; d < range.end && d <= now; d = day(d, 1)) out.push({ label: short(d), start: d, end: day(d, 1) });
  return out;
}

export function sum(items: Item[]): number {
  return items.reduce((a, e) => a + e.amount, 0);
}

export function within<T extends Item>(items: T[], start: Date, end: Date): T[] {
  return items.filter((e) => { const t = new Date(e.spent_at); return t >= start && t < end; });
}

export function byCategory(items: Item[]): { category: string; total: number }[] {
  const totals = new Map<string, number>();
  for (const e of items) totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount);
  return [...totals].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);
}

/** Nama file PDF yang langsung bisa dipakai: nama, rentang tanggal, filter, dan waktu ekspor. */
export function reportFileName(name: string, range: Range, filter: string, now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const iso = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const who = name.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'User';
  const last = day(range.end, -1);
  const period = iso(range.start) === iso(last) ? iso(range.start) : `${iso(range.start)}_to_${iso(last)}`;
  const kind = filter[0].toUpperCase() + filter.slice(1);
  return `DatingBudget_${who}_${period}_${kind}_exported_${iso(now)}_${two(now.getHours())}${two(now.getMinutes())}.pdf`;
}
