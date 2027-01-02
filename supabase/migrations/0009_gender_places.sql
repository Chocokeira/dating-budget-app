-- Gender di profil, halaman Places (dipakai berdua), dan daftar awal tempat.
-- Aman dijalankan sekali. Jalankan seluruh isi file.

-- ===== Gender: menentukan warna tiap orang, harus terbaca oleh HP pasangan =====
alter table profiles add column gender text check (gender in ('male','female'));
grant update (gender) on profiles to authenticated;

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, display_name, gender)
  values (new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''), split_part(new.email,'@',1), 'Pengguna'), 60),
    case when new.raw_user_meta_data->>'gender' in ('male','female') then new.raw_user_meta_data->>'gender' end);
  insert into notification_prefs(user_id) values (new.id);
  return new;
end $$;

-- ===== Places =====
create table place_categories (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references couples(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 30),
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, couple_id)
);
create unique index on place_categories(couple_id, lower(name));

create table places (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references couples(id) on delete cascade,
  category_id uuid not null,
  name text not null check (length(trim(name)) between 1 and 100),
  rating numeric(3,1) check (rating between 1 and 10),   -- kosong = belum dikunjungi
  position int not null default 0,
  created_at timestamptz not null default now(),
  foreign key (category_id, couple_id) references place_categories(id, couple_id) on update cascade
);
create index on places(couple_id);

alter table place_categories enable row level security;
alter table places enable row level security;
create policy place_categories_couple on place_categories for all
  using (couple_id = current_couple_id()) with check (couple_id = current_couple_id());
create policy places_couple on places for all
  using (couple_id = current_couple_id()) with check (couple_id = current_couple_id());
revoke all on place_categories, places from anon, authenticated;
grant select, insert, update, delete on place_categories, places to authenticated;
grant all on place_categories, places to service_role;

-- Penanda agar daftar awal hanya pernah dimasukkan satu kali.
create table places_seed (done boolean primary key default true check (done), couple_id uuid, seeded_at timestamptz not null default now());
alter table places_seed enable row level security;
revoke all on places_seed from anon, authenticated;

create function seed_places(p_couple uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into places_seed(couple_id) values (p_couple) on conflict do nothing;
  if not found then return; end if;
  insert into place_categories(couple_id, name, position) values (p_couple, 'Makan', 1), (p_couple, 'Cafe', 2), (p_couple, 'Jajan', 3)
    on conflict do nothing;
  insert into places(couple_id, category_id, name, rating, position)
  select p_couple, c.id, v.name, v.rating, v.position
  from (values
    ('Makan', 'Martabak Har', 6::numeric, 1),
    ('Makan', 'Kedai Kopi Kube', 6.5::numeric, 2),
    ('Makan', 'Hong Kong Town', 7::numeric, 3),
    ('Makan', 'Ayam Van Java', 8.5::numeric, 4),
    ('Makan', 'Ayam penyet Pasti Mantap', 8.3::numeric, 5),
    ('Makan', 'Pondok Kopi', 8.5::numeric, 6),
    ('Makan', 'Mitra Cajo', 8.5::numeric, 7),
    ('Makan', 'Kobie (Cheesecake mantap)', 7.5::numeric, 8),
    ('Makan', 'Soto Medan Lezat', 9::numeric, 9),
    ('Makan', 'Bebek Carok', 7.8::numeric, 10),
    ('Makan', 'Thizuu depan MW', 8.5::numeric, 11),
    ('Makan', 'Warung Bang Lay', 6.8::numeric, 12),
    ('Makan', 'Gultik Pak Wongso', 8::numeric, 13),
    ('Makan', 'Mie Ayam Cendol Djayanti', 5.5::numeric, 14),
    ('Makan', 'Nasi Padang Budi Mulia', 8::numeric, 15),
    ('Makan', 'Yangs Chicken', 8::numeric, 16),
    ('Makan', 'Borneo 77', 7.5::numeric, 17),
    ('Makan', 'R Pizza', 8.5::numeric, 18),
    ('Makan', 'Pak Made', null::numeric, 19),
    ('Makan', 'Soto Betawi Wak Itin', null::numeric, 20),
    ('Makan', 'Sop Tulang Millenia Batam', null::numeric, 21),
    ('Makan', 'Warung Pasta', null::numeric, 22),
    ('Makan', 'Es Wonder', null::numeric, 23),
    ('Makan', 'Ketoprak Indomie', null::numeric, 24),
    ('Makan', 'Podomoro', null::numeric, 25),
    ('Makan', 'Taliwang Kencana', null::numeric, 26),
    ('Makan', 'Kira Sushi', null::numeric, 27),
    ('Makan', 'Ayam bakar chaniago', null::numeric, 28),
    ('Makan', 'Angetin', null::numeric, 29),
    ('Makan', 'Gohanku (Nasi Uduk Jepang)', null::numeric, 30),
    ('Cafe', 'Mula Cafe', null::numeric, 31),
    ('Cafe', 'Kahnoom Cafe', null::numeric, 32),
    ('Cafe', 'Ka e ru Cafe', null::numeric, 33),
    ('Cafe', 'Gazoz Cafe', null::numeric, 34),
    ('Cafe', 'Aroma Signature', null::numeric, 35),
    ('Cafe', 'Mentari Kopitiam', null::numeric, 36),
    ('Cafe', 'AYCE ShaoKao', null::numeric, 37),
    ('Jajan', 'After Meal', 6::numeric, 38),
    ('Jajan', 'Subways', null::numeric, 39),
    ('Jajan', 'Jus Kita', null::numeric, 40),
    ('Jajan', 'Sin Sin Korean Snack', null::numeric, 41)
  ) as v(category, name, rating, position)
  join place_categories c on c.couple_id = p_couple and lower(c.name) = lower(v.category);
end $$;
revoke execute on function seed_places(uuid) from public, anon, authenticated;

-- Dipanggil aplikasi saat halaman Places dibuka.
create function init_places() returns void
language plpgsql security definer set search_path = public as $$
declare mine uuid;
begin
  mine := current_couple_id();
  if mine is null then return; end if;
  if (select count(*) from couple_members where couple_id = mine) = 2 then perform seed_places(mine); end if;
  if not exists (select 1 from place_categories where couple_id = mine) then
    insert into place_categories(couple_id, name, position) values (mine, 'Makan', 1), (mine, 'Cafe', 2), (mine, 'Jajan', 3)
      on conflict do nothing;
  end if;
end $$;
revoke execute on function init_places() from public, anon;
grant execute on function init_places() to authenticated;

-- Saat dua ruang digabung, Places juga ikut.
create or replace function join_couple(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare target uuid; mine uuid; result uuid; others uuid[]; fresh text; carry boolean;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select id into target from couples where code = upper(trim(p_code)) for update;
  if target is null then raise exception 'INVALID_CODE'; end if;
  mine := current_couple_id();
  if mine = target then raise exception 'OWN_CODE'; end if;
  if mine is not null then
    perform 1 from couples where id = mine for update;
    if (select count(*) from couple_members where couple_id = mine) > 1 then raise exception 'ALREADY_IN_COUPLE'; end if;
  end if;
  if (select count(*) from couple_members where couple_id = target) >= 2 then raise exception 'COUPLE_FULL'; end if;
  select coalesce(array_agg(user_id), '{}') into others from couple_members where couple_id = target;

  result := target;
  -- Kode milik ruang yang pernah dipakai dengan orang lain: pasangan baru mulai dari ruang kosong.
  if exists (select 1 from couple_former where couple_id = target)
     and not exists (select 1 from couple_former where couple_id = target and user_id = auth.uid()) then
    loop
      fresh := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      exit when not exists (select 1 from couples where code = fresh);
    end loop;
    insert into couples(code) values (fresh) returning id into result;
    update couple_members set couple_id = result where couple_id = target;
  end if;

  if mine is null then
    insert into couple_members(user_id, couple_id) values (auth.uid(), result);
    return result;
  end if;

  -- Data saya ikut pindah hanya jika ruang lama saya belum pernah dipakai berdua,
  -- atau saya kembali berpasangan dengan orang yang sama.
  carry := not exists (select 1 from couple_former where couple_id = mine)
    or exists (select 1 from couple_former where couple_id = mine and user_id = any(others));
  update couple_members set couple_id = result where user_id = auth.uid();
  if carry then
    update date_plans set couple_id = result where couple_id = mine;
    update wallet_contributions set couple_id = result where couple_id = mine;
    update expenses set couple_id = result where couple_id = mine;
    update couples t set
      savings_goal = case when t.savings_goal = 0 then o.savings_goal else t.savings_goal end,
      dating_limit = case when t.dating_limit = 0 then o.dating_limit else t.dating_limit end
      from couples o where t.id = result and o.id = mine;
    -- Daftar tempat ikut pindah; kategori bernama sama digabung, tempat kembar tidak digandakan.
    delete from places p using places t, place_categories pc, place_categories tc
      where p.couple_id = mine and t.couple_id = result and pc.id = p.category_id and tc.id = t.category_id
        and lower(pc.name) = lower(tc.name) and lower(p.name) = lower(t.name) and (p.rating is null or t.rating is not null);
    delete from places t using places p, place_categories pc, place_categories tc
      where p.couple_id = mine and t.couple_id = result and pc.id = p.category_id and tc.id = t.category_id
        and lower(pc.name) = lower(tc.name) and lower(p.name) = lower(t.name);
    update places p set category_id = tc.id, couple_id = result
      from place_categories pc, place_categories tc
      where p.couple_id = mine and pc.id = p.category_id and tc.couple_id = result and lower(tc.name) = lower(pc.name);
    delete from place_categories pc using place_categories tc
      where pc.couple_id = mine and tc.couple_id = result and lower(tc.name) = lower(pc.name);
    update place_categories set couple_id = result where couple_id = mine;   -- tempatnya ikut (on update cascade)
    delete from couples where id = mine;
  end if;
  return result;
end $$;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table place_categories, places, profiles;
  end if;
end $$;

-- Jika sudah tepat ada satu pasangan berdua, daftar awal langsung dimasukkan sekarang.
do $$ declare pairs uuid[]; begin
  select array_agg(couple_id) into pairs from (select couple_id from couple_members group by couple_id having count(*) = 2) x;
  if array_length(pairs, 1) = 1 then perform seed_places(pairs[1]); end if;
end $$;

select (select count(*) from places) as jumlah_tempat, (select count(*) from place_categories) as jumlah_kategori;
