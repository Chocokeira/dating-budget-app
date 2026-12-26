export const CATEGORIES = {
  food_beverage: { label: 'Makanan & Minuman', emoji: '🍜' },
  transportation: { label: 'Transportasi', emoji: '🛵' },
  shopping: { label: 'Belanja', emoji: '🛍️' },
  entertainment: { label: 'Hiburan', emoji: '🎬' },
  dating: { label: 'Dating', emoji: '💕' },
  others: { label: 'Lainnya', emoji: '✨' },
} as const;

export const METHODS = {
  cash: 'Tunai', qris: 'QRIS', e_wallet: 'E-Wallet', bank_transfer: 'Transfer',
  debit_card: 'Kartu Debit', credit_card: 'Kartu Kredit', other: 'Lainnya',
} as const;

export type Category = keyof typeof CATEGORIES;
export type Method = keyof typeof METHODS;
export type ExpenseType = 'personal' | 'dating';

export type Expense = {
  id: string; created_by: string; paid_by: string; couple_id: string | null; type: ExpenseType;
  name: string; amount: number; category: Category; method: Method; spent_at: string; note: string | null;
};

export type Contribution = { id: string; user_id: string; amount: number; note: string | null; contributed_at: string };
export type Member = { user_id: string; name: string; monthly_target: number };

export function monthRange(offset: number) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 1);
  return { start, end };
}

const MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
export const monthLabel = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
export const dateLabel = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
export const timeLabel = (d: Date) => `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;

const MESSAGES: [string, string][] = [
  ['Invalid login credentials', 'Email atau kata sandi salah.'],
  ['Email not confirmed', 'Email belum dikonfirmasi. Cek kotak masuk kamu.'],
  ['User already registered', 'Email sudah terdaftar.'],
  ['INVALID_CODE', 'Couple Code tidak ditemukan.'],
  ['COUPLE_FULL', 'Kode ini sudah dipakai dua orang.'],
  ['ALREADY_IN_COUPLE', 'Akun kamu sudah terhubung.'],
  ['ONLY_CREATOR_CAN_CHANGE_TYPE', 'Hanya pencatat yang boleh mengubah jenis transaksi.'],
  ['Network request failed', 'Tidak ada koneksi internet.'],
  ['schema cache', 'Database belum disiapkan. Jalankan file SQL di Supabase.'],
];
export function friendlyError(e: { message?: string } | null | undefined): string {
  const msg = e?.message ?? '';
  return MESSAGES.find(([k]) => msg.includes(k))?.[1] ?? `Terjadi kesalahan: ${msg || 'tidak diketahui'}`;
}
