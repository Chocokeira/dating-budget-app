const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** "Today", "Yesterday", "12 Dec", atau "12 Dec 2025" untuk tahun lain. */
export function dayTitle(date: Date, now = new Date()): string {
  if (sameDay(date, now)) return 'Today';
  if (sameDay(date, new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return 'Yesterday';
  return `${date.getDate()} ${MONTHS[date.getMonth()]}${date.getFullYear() === now.getFullYear() ? '' : ` ${date.getFullYear()}`}`;
}

/** Mengelompokkan data yang sudah urut terbaru menjadi bagian per tanggal. */
export function groupByDay<T extends { spent_at: string; amount: number }>(items: T[], now = new Date()) {
  const sections: { key: string; title: string; total: number; data: T[] }[] = [];
  for (const item of items) {
    const date = new Date(item.spent_at);
    const key = date.toDateString();
    let section = sections[sections.length - 1];
    if (section?.key !== key) sections.push(section = { key, title: dayTitle(date, now), total: 0, data: [] });
    section.total += item.amount;
    section.data.push(item);
  }
  return sections;
}

/** Perubahan dibanding periode sebelumnya dalam persen; null jika tidak ada pembanding. */
export function percentChange(current: number, previous: number): number | null {
  return previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
}
