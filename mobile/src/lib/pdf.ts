import { CATEGORIES, dateLabel, type Contribution, type Expense } from './data';
import { formatRupiah } from './money';
import type { Plan } from './plans';

type Bar = { label: string; value: number; color: string };

// Teks dari pengguna harus di-escape agar tidak dibaca sebagai HTML.
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function bars(data: Bar[]) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return data.map((d) => `<div>${esc(d.label)}: <b>${formatRupiah(d.value)}</b>
    <div style="height:10px;border-radius:5px;background:${d.color};width:${(d.value / max) * 100}%"></div></div>`).join('');
}

const table = (head: string[], rows: string[][]) => rows.length
  ? `<table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`
  : '<p>Tidak ada data.</p>';

export function reportHtml(d: {
  label: string; filter: string; items: Expense[]; categories: Bar[]; compare: Bar[]; plans: Plan[];
  contribs: Contribution[]; nameOf: (id: string) => string;
}) {
  const total = d.items.reduce((a, e) => a + e.amount, 0);
  return `<html><head><meta charset="utf-8"><style>
    body{font-family:sans-serif;color:#43303A;padding:24px;font-size:12px;-webkit-print-color-adjust:exact}
    h1{color:#E4608C;margin-bottom:0} h2{color:#9B7EDE;margin-top:24px}
    table{width:100%;border-collapse:collapse} th{background:#FCE3EC;text-align:left} th,td{padding:6px;border-bottom:1px solid #eee}
    tr{page-break-inside:avoid}
  </style></head><body>
  <h1>Laporan Pengeluaran</h1>
  <p>${esc(d.label)} · Filter: ${d.filter === 'all' ? 'Semua' : d.filter === 'dating' ? 'Dating' : 'Personal'}<br>Total: <b>${formatRupiah(total)}</b></p>
  <h2>Kategori</h2>${d.categories.length ? bars(d.categories) : '<p>Tidak ada data.</p>'}
  <h2>Personal vs Dating</h2>${bars(d.compare)}
  <h2>Rencana vs realisasi</h2>${table(['Dating', 'Rencana', 'Realisasi', 'Selisih'],
    d.plans.map((p) => [esc(p.title), formatRupiah(p.planned), formatRupiah(p.actual), formatRupiah(p.planned - p.actual)]))}
  <h2>Kontribusi wallet</h2>${table(['Tanggal', 'Nama', 'Nominal'],
    d.contribs.map((c) => [dateLabel(new Date(c.contributed_at)), esc(d.nameOf(c.user_id)), formatRupiah(c.amount)]))}
  <h2>Rincian transaksi</h2>${table(['Tanggal', 'Nama', 'Kategori', 'Jenis', 'Nominal'],
    d.items.map((e) => [dateLabel(new Date(e.spent_at)), esc(e.name), CATEGORIES[e.category].label, e.type === 'dating' ? 'Dating' : 'Personal', formatRupiah(e.amount)]))}
  </body></html>`;
}
