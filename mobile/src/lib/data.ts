import type Ionicons from '@expo/vector-icons/Ionicons';

export type IconName = keyof typeof Ionicons.glyphMap;

export const CATEGORIES = {
  food_beverage: { label: 'Food & Beverage', short: 'Food', icon: 'restaurant' },
  transportation: { label: 'Transportation', short: 'Transport', icon: 'bicycle' },
  shopping: { label: 'Shopping', short: 'Shopping', icon: 'bag-handle' },
  entertainment: { label: 'Entertainment', short: 'Fun', icon: 'film' },
  others: { label: 'Others', short: 'Other', icon: 'ellipsis-horizontal' },
  dating: { label: 'Dating', short: 'Dating', icon: 'heart' },
} as const satisfies Record<string, { label: string; short: string; icon: IconName }>;

export const METHODS = {
  cash: { label: 'Cash', icon: 'cash-outline' },
  qris: { label: 'QRIS', icon: 'qr-code-outline' },
  e_wallet: { label: 'E-Wallet', icon: 'phone-portrait-outline' },
  bank_transfer: { label: 'Bank Transfer', icon: 'swap-horizontal-outline' },
  debit_card: { label: 'Debit Card', icon: 'card-outline' },
  credit_card: { label: 'Credit Card', icon: 'card' },
  other: { label: 'Other', icon: 'ellipsis-horizontal' },
} as const satisfies Record<string, { label: string; icon: IconName }>;

export type Category = keyof typeof CATEGORIES;
export type Method = keyof typeof METHODS;
export type ExpenseType = 'personal' | 'dating';

export type Expense = {
  id: string; created_by: string; paid_by: string; couple_id: string | null; type: ExpenseType;
  name: string; amount: number; category: Category; method: Method; spent_at: string; note: string | null; created_at?: string; activity_id?: string | null;
};

export type Contribution = { id: string; user_id: string; amount: number; note: string | null; contributed_at: string };
export type Gender = 'male' | 'female';
/** gender: null = belum dipilih, undefined = database belum diperbarui. */
export type Member = { user_id: string; name: string; monthly_target: number; gender?: Gender | null };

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
  ['Email address not authorized', 'This email can\'t receive messages yet. Email sending needs setup (see the guide).'],
  ['rate limit', 'Too many emails. Try again in an hour.'],
  ['should be different', 'The new password must be different from the old one.'],
  ['already been registered', 'That email is already used by another account.'],
  ['init_places', 'Run 0009_gender_places.sql in Supabase first.'],
  ['place_categories_couple_id_lower', 'That category already exists.'],
  ['NO_PARTNER', 'You have no partner to disconnect from.'],
  ['leave_couple', 'Run 0008_disconnect_partner.sql in Supabase first.'],
  ['Email not confirmed', 'Email not confirmed. Check your inbox.'],
  ['User already registered', 'This email is already registered.'],
  ['INVALID_CODE', 'Couple Code not found.'],
  ['OWN_CODE', "That's your own code. Send it to your partner."],
  ['COUPLE_FULL', 'This code is already used by two people.'],
  ['ALREADY_IN_COUPLE', 'Your account is already connected.'],
  ['ONLY_CREATOR_CAN_CHANGE_TYPE', 'Only the person who recorded it can change the type.'],
  ['Network request failed', 'No internet connection.'],
  ["'note' column", 'Run the 0010 file in Supabase to save notes.'],
  ['schema cache', 'Database is not set up. Run the SQL files in Supabase.'],
];
export function friendlyError(e: { message?: string } | null | undefined): string {
  const msg = e?.message ?? '';
  return MESSAGES.find(([k]) => msg.includes(k))?.[1] ?? `Something went wrong: ${msg || 'unknown'}`;
}
