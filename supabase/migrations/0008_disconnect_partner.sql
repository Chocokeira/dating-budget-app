-- Putus dan sambung pasangan. Riwayat dating milik pasangan itu: tidak pernah terlihat oleh pasangan baru.
create table couple_former (
  couple_id uuid not null references couples(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  primary key (couple_id, user_id)
);
alter table couple_former enable row level security;   -- tanpa policy = tertutup untuk klien
revoke all on couple_former from anon, authenticated;

create function leave_couple() returns void
language plpgsql security definer set search_path = public as $$
declare mine uuid; fresh text;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  mine := current_couple_id();
  if mine is null then raise exception 'NOT_IN_COUPLE'; end if;
  perform 1 from couples where id = mine for update;
  if (select count(*) from couple_members where couple_id = mine) < 2 then raise exception 'NO_PARTNER'; end if;
  insert into couple_former(couple_id, user_id) values (mine, auth.uid()) on conflict do nothing;
  delete from couple_members where user_id = auth.uid();
  -- kode diganti, sehingga yang keluar hanya bisa kembali jika diberi kode baru
  loop
    fresh := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from couples where code = fresh);
  end loop;
  update couples set code = fresh where id = mine;
end $$;
revoke execute on function leave_couple() from public, anon;
grant execute on function leave_couple() to authenticated;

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
    delete from couples where id = mine;
  end if;
  return result;
end $$;

-- Setelah pasangan keluar, transaksi lamanya tetap bisa diubah oleh yang masih tinggal.
-- Keanggotaan hanya diperiksa ulang bila pemilik, pembayar, atau pasangan transaksi berubah (RLS tetap berlaku).
create or replace function guard_expense() returns trigger
language plpgsql security definer set search_path = public as $$
declare check_members boolean := true;
begin
  if tg_op = 'UPDATE' then
    if new.created_by <> old.created_by then raise exception 'CREATOR_IMMUTABLE'; end if;
    if new.type <> old.type and auth.uid() is distinct from old.created_by then
      raise exception 'ONLY_CREATOR_CAN_CHANGE_TYPE';
    end if;
    new.updated_at := now();
    check_members := new.type <> old.type or new.couple_id is distinct from old.couple_id or new.paid_by <> old.paid_by;
  end if;
  if new.type = 'dating' then
    if check_members and (
       not exists (select 1 from couple_members where user_id = new.created_by and couple_id = new.couple_id)
       or not exists (select 1 from couple_members where user_id = new.paid_by and couple_id = new.couple_id)) then
      raise exception 'NOT_COUPLE_MEMBER';
    end if;
    if new.activity_id is not null and not exists (
      select 1 from date_activities a join date_plans p on p.id = a.plan_id
      where a.id = new.activity_id and p.couple_id = new.couple_id) then
      raise exception 'ACTIVITY_NOT_IN_COUPLE';
    end if;
  end if;
  return new;
end $$;
