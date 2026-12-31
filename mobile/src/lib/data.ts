export const CATEGORIES = {
  food_beverage: { label: 'Food & Beverage', emoji: '🍜' },
  transportation: { label: 'Transportation', emoji: '🛵' },
  shopping: { label: 'Shopping', emoji: '🛍️' },
  entertainment: { label: 'Entertainment', emoji: '🎬' },
  dating: { label: 'Dating', emoji: '💕' },
  others: { label: 'Others', emoji: '✨' },
} as const;

export const METHODS = {
  cash: 'Cash', qris: 'QRIS', e_wallet: 'E-Wallet', bank_transfer: 'Bank Transfer',
  debit_card: 'Debit Card', credit_card: 'Credit Card', other: 'Other',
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

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export const monthLabel = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
export const dateLabel = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
export const timeLabel = (d: Date) => `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;

const MESSAGES: [string, string][] = [
  ['Invalid login credentials', 'Wrong email or password.'],
  ['Email not confirmed', 'Email not confirmed. Check your inbox.'],
  ['User already registered', 'This email is already registered.'],
  ['INVALID_CODE', 'Couple Code not found.'],
  ['OWN_CODE', "That's your own code. Send it to your partner."],
  ['COUPLE_FULL', 'This code is already used by two people.'],
  ['ALREADY_IN_COUPLE', 'Your account is already connected.'],
  ['ONLY_CREATOR_CAN_CHANGE_TYPE', 'Only the person who recorded it can change the type.'],
  ['Network request failed', 'No internet connection.'],
  ['schema cache', 'Database is not set up. Run the SQL files in Supabase.'],
];
export function friendlyError(e: { message?: string } | null | undefined): string {
  const msg = e?.message ?? '';
  return MESSAGES.find(([k]) => msg.includes(k))?.[1] ?? `Something went wrong: ${msg || 'unknown'}`;
}
