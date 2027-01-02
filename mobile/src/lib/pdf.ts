import { CATEGORIES, dateLabel, type Contribution, type Expense } from './data';
import { formatRupiah } from './money';
import { C, THEMES } from '../theme';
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
  : '<p>No data.</p>';

export function reportHtml(d: {
  owner: string; exportedAt: string; label: string; filter: string; items: Expense[]; categories: Bar[]; compare: Bar[]; plans: Plan[];
  contribs: Contribution[]; nameOf: (id: string) => string;
}) {
  const total = d.items.reduce((a, e) => a + e.amount, 0);
  return `<html><head><meta charset="utf-8"><style>
    body{font-family:sans-serif;color:${THEMES.pink.text};padding:24px;font-size:12px;-webkit-print-color-adjust:exact}
    h1{color:${C.primary};margin-bottom:0} h2{color:${C.accent};margin-top:24px}
    table{width:100%;border-collapse:collapse} th{background:${THEMES.pink.surface};text-align:left} th,td{padding:6px;border-bottom:1px solid ${THEMES.pink.border}}
    tr{page-break-inside:avoid}
  </style></head><body>
  <h1>Spending Report</h1>
  <p>${esc(d.owner)} · exported ${esc(d.exportedAt)}<br>${esc(d.label)} · Filter: ${d.filter === 'all' ? 'All' : d.filter === 'dating' ? 'Dating' : 'Personal'}<br>Total: <b>${formatRupiah(total)}</b></p>
  <h2>Categories</h2>${d.categories.length ? bars(d.categories) : '<p>No data.</p>'}
  <h2>Personal vs Dating</h2>${bars(d.compare)}
  <h2>Planned vs actual</h2>${table(['Date plan', 'Planned', 'Actual', 'Difference'],
    d.plans.map((p) => [esc(p.title), formatRupiah(p.planned), formatRupiah(p.actual), formatRupiah(p.planned - p.actual)]))}
  <h2>Wallet contributions</h2>${table(['Date', 'Name', 'Amount'],
    d.contribs.map((c) => [dateLabel(new Date(c.contributed_at)), esc(d.nameOf(c.user_id)), formatRupiah(c.amount)]))}
  <h2>Transactions</h2>${table(['Date', 'Name', 'Category', 'Type', 'Amount'],
    d.items.map((e) => [dateLabel(new Date(e.spent_at)), esc(e.name), CATEGORIES[e.category].label, e.type === 'dating' ? 'Dating' : 'Personal', formatRupiah(e.amount)]))}
  </body></html>`;
}
