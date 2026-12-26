-- Fungsi, trigger, Row Level Security, dan view.

create function current_couple_id() returns uuid
language sql stable security definer set search_path = public as
$$ select couple_id from couple_members where user_id = auth.uid() $$;

create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, display_name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''), split_part(new.email,'@',1), 'Pengguna'), 60));
  insert into notification_prefs(user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function handle_new_user();

-- Membuat pasangan baru dan mengembalikan Couple Code 8 karakter (tanpa 0/O/1/I).
create function create_couple() returns text
language plpgsql security definer set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid());
  new_code text := '';
  new_id uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if current_couple_id() is not null then raise exception 'ALREADY_IN_COUPLE'; end if;
  -- byte 0-5 dan 10-11 dari UUID v4 sepenuhnya acak
  for i in 0..7 loop
    new_code := new_code || substr(alphabet, 1 + get_byte(bytes, (array[0,1,2,3,4,5,10,11])[i+1]) % 32, 1);
  end loop;
  insert into couples(code) values (new_code) returning id into new_id;
  insert into couple_members(user_id, couple_id) values (auth.uid(), new_id);
  return new_code;
end $$;

create function join_couple(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if current_couple_id() is not null then raise exception 'ALREADY_IN_COUPLE'; end if;
  -- for update: dua orang yang join bersamaan diproses bergantian
  select id into target from couples where code = upper(trim(p_code)) for update;
  if target is null then raise exception 'INVALID_CODE'; end if;
  if (select count(*) from couple_members where couple_id = target) >= 2 then raise exception 'COUPLE_FULL'; end if;
  insert into couple_members(user_id, couple_id) values (auth.uid(), target);
  return target;
end $$;

create function set_monthly_target(p_amount bigint) returns void
language sql security definer set search_path = public as
$$ update couple_members set monthly_target = p_amount where user_id = auth.uid() $$;

-- Verifikasi nomor WA: pengguna mengirim "HUBUNGKAN <kode>" dari nomornya sendiri.
create function create_whatsapp_link_code() returns text
language plpgsql security definer set search_path = public as $$
declare c text := upper(substr(replace(gen_random_uuid()::text,'-',''), 1, 8));
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  insert into whatsapp_link_codes values (auth.uid(), c, now() + interval '10 minutes')
  on conflict (user_id) do update set code = excluded.code, expires_at = excluded.expires_at;
  return c;
end $$;

create function guard_expense() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.created_by <> old.created_by then raise exception 'CREATOR_IMMUTABLE'; end if;
    if new.type <> old.type and auth.uid() is distinct from old.created_by then
      raise exception 'ONLY_CREATOR_CAN_CHANGE_TYPE';
    end if;
    new.updated_at := now();
  end if;
  if new.type = 'dating' then
    if not exists (select 1 from couple_members where user_id = new.created_by and couple_id = new.couple_id)
       or not exists (select 1 from couple_members where user_id = new.paid_by and couple_id = new.couple_id) then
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
create trigger expenses_guard before insert or update on expenses
for each row execute function guard_expense();

alter table profiles enable row level security;
alter table couples enable row level security;
alter table couple_members enable row level security;
alter table date_plans enable row level security;
alter table date_activities enable row level security;
alter table expenses enable row level security;
alter table wallet_contributions enable row level security;
alter table notification_prefs enable row level security;
alter table device_tokens enable row level security;
alter table whatsapp_links enable row level security;
alter table whatsapp_link_codes enable row level security;
alter table whatsapp_inbox enable row level security;   -- tanpa policy = tertutup untuk klien
alter table whatsapp_drafts enable row level security;  -- idem

create policy profiles_read on profiles for select using (
  id = auth.uid() or id in (select user_id from couple_members where couple_id = current_couple_id()));
create policy profiles_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy couples_read on couples for select using (id = current_couple_id());
create policy members_read on couple_members for select using (user_id = auth.uid() or couple_id = current_couple_id());

create policy plans_all on date_plans for all
  using (couple_id = current_couple_id()) with check (couple_id = current_couple_id());
create policy activities_all on date_activities for all
  using (exists (select 1 from date_plans p where p.id = plan_id and p.couple_id = current_couple_id()))
  with check (exists (select 1 from date_plans p where p.id = plan_id and p.couple_id = current_couple_id()));

-- Aturan privasi utama: personal = hanya pembuatnya; dating = berdua.
create policy expenses_read on expenses for select using (
  (type = 'personal' and created_by = auth.uid()) or (type = 'dating' and couple_id = current_couple_id()));
create policy expenses_insert on expenses for insert with check (
  created_by = auth.uid() and (type = 'personal' or couple_id = current_couple_id()));
create policy expenses_update on expenses for update
  using ((type = 'personal' and created_by = auth.uid()) or (type = 'dating' and couple_id = current_couple_id()))
  with check ((type = 'personal' and created_by = auth.uid()) or (type = 'dating' and couple_id = current_couple_id()));
create policy expenses_delete on expenses for delete using (
  (type = 'personal' and created_by = auth.uid()) or (type = 'dating' and couple_id = current_couple_id()));

create policy contrib_read on wallet_contributions for select using (couple_id = current_couple_id());
create policy contrib_insert on wallet_contributions for insert with check (couple_id = current_couple_id() and user_id = auth.uid());
create policy contrib_update on wallet_contributions for update
  using (couple_id = current_couple_id() and user_id = auth.uid())
  with check (couple_id = current_couple_id() and user_id = auth.uid());
create policy contrib_delete on wallet_contributions for delete using (couple_id = current_couple_id() and user_id = auth.uid());

create policy prefs_own on notification_prefs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy tokens_own on device_tokens for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy wa_read on whatsapp_links for select using (user_id = auth.uid());
create policy wa_delete on whatsapp_links for delete using (user_id = auth.uid());

-- Saldo TIDAK disimpan, tetapi dihitung dari transaksi: edit/hapus otomatis akurat,
-- dan sisa bulan lalu otomatis terbawa.
create view wallet_balances with (security_invoker = true) as
select c.id as couple_id,
       coalesce(i.total, 0)::bigint as total_in,
       coalesce(o.total, 0)::bigint as total_out,
       (coalesce(i.total, 0) - coalesce(o.total, 0))::bigint as balance
from couples c
left join (select couple_id, sum(amount) total from wallet_contributions group by 1) i on i.couple_id = c.id
left join (select couple_id, sum(amount) total from expenses where type = 'dating' group by 1) o on o.couple_id = c.id;

create view activity_budgets with (security_invoker = true) as
select a.id as activity_id, a.plan_id, a.name, a.position, a.planned_amount,
       coalesce(sum(e.amount), 0)::bigint as actual_amount,
       (a.planned_amount - coalesce(sum(e.amount), 0))::bigint as remaining
from date_activities a left join expenses e on e.activity_id = a.id
group by a.id;

-- Hak akses: anonim tidak boleh apa pun.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon;
grant select on profiles, couples, couple_members, wallet_balances, activity_budgets to authenticated;
grant update (display_name) on profiles to authenticated;
grant select, insert, update, delete on date_plans, date_activities, expenses, wallet_contributions, notification_prefs, device_tokens to authenticated;
grant select, delete on whatsapp_links to authenticated;
grant execute on function current_couple_id(), create_couple(), join_couple(text), set_monthly_target(bigint), create_whatsapp_link_code() to authenticated;
grant all on all tables in schema public to service_role;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table expenses, wallet_contributions, date_plans, date_activities, couple_members;
  end if;
end $$;
