-- Dating Budget & Expense Tracker: skema inti.
-- Semua nominal disimpan sebagai bigint (rupiah utuh), bukan float.

create type expense_type as enum ('personal', 'dating');
create type expense_category as enum ('food_beverage','transportation','shopping','entertainment','dating','others');
create type payment_method as enum ('cash','bank_transfer','qris','e_wallet','debit_card','credit_card','other');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(display_name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table couples (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  created_at timestamptz not null default now()
);

-- user_id sebagai primary key: satu akun hanya bisa berada di satu pasangan.
create table couple_members (
  user_id uuid primary key references profiles(id) on delete cascade,
  couple_id uuid not null references couples(id) on delete cascade,
  monthly_target bigint not null default 0 check (monthly_target >= 0),
  joined_at timestamptz not null default now()
);
create index on couple_members(couple_id);

create table date_plans (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references couples(id) on delete cascade,
  title text not null check (length(title) between 1 and 100),
  starts_at timestamptz not null,
  location text,
  note text,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on date_plans(couple_id, starts_at);

create table date_activities (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references date_plans(id) on delete cascade,
  name text not null check (length(name) between 1 and 100),
  planned_amount bigint not null default 0 check (planned_amount >= 0),
  position int not null default 0
);
create index on date_activities(plan_id);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references profiles(id) on delete cascade,
  paid_by uuid not null default auth.uid() references profiles(id),
  couple_id uuid references couples(id) on delete cascade,
  type expense_type not null,
  name text not null check (length(name) between 1 and 120),
  amount bigint not null check (amount > 0),
  category expense_category not null default 'others',
  method payment_method not null default 'cash',
  spent_at timestamptz not null default now(),
  note text,
  activity_id uuid references date_activities(id) on delete set null,
  source text not null default 'app' check (source in ('app','whatsapp')),
  client_request_id uuid,               -- cegah dobel saat tombol ditekan dua kali
  wa_message_id text unique,            -- cegah dobel saat Meta mengirim ulang webhook
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (created_by, client_request_id),
  check ((type = 'dating' and couple_id is not null)
      or (type = 'personal' and couple_id is null and activity_id is null and paid_by = created_by))
);
create index on expenses(created_by, spent_at desc);
create index on expenses(couple_id, spent_at desc);
create index on expenses(activity_id);

create table wallet_contributions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references couples(id) on delete cascade,
  user_id uuid not null default auth.uid() references profiles(id),
  amount bigint not null check (amount > 0),
  note text,
  contributed_at timestamptz not null default now(),
  client_request_id uuid,
  unique (user_id, client_request_id)
);
create index on wallet_contributions(couple_id, contributed_at desc);

create table notification_prefs (
  user_id uuid primary key references profiles(id) on delete cascade,
  date_reminder boolean not null default true,
  budget_day boolean not null default true,
  budget_80 boolean not null default true,
  over_budget boolean not null default true,
  low_wallet boolean not null default true,
  contribution_reminder boolean not null default true,
  monthly_summary boolean not null default true,
  low_wallet_threshold bigint not null default 100000 check (low_wallet_threshold >= 0)
);

create table device_tokens (
  token text primary key,
  user_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  updated_at timestamptz not null default now()
);

create table whatsapp_links (
  user_id uuid primary key references profiles(id) on delete cascade,
  phone text not null unique,
  verified_at timestamptz not null default now()
);
create table whatsapp_link_codes (
  user_id uuid primary key references profiles(id) on delete cascade,
  code text not null,
  expires_at timestamptz not null
);
-- Hanya diakses server (service role): antrean pesan & draf yang menunggu konfirmasi.
create table whatsapp_inbox (
  wa_message_id text primary key,
  phone text not null,
  payload jsonb not null,
  status text not null default 'received' check (status in ('received','processed','failed')),
  received_at timestamptz not null default now()
);
create table whatsapp_drafts (
  phone text primary key,
  draft jsonb not null,
  expires_at timestamptz not null
);
