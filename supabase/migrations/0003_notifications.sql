-- Notifikasi, pengingat terjadwal, dan penautan nomor WhatsApp.

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null,               -- sama dengan nama kolom di notification_prefs
  title text not null,
  body text not null,
  dedupe_key text not null,         -- satu kejadian hanya diberitahukan sekali
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index on notifications(user_id, created_at desc);

alter table notifications enable row level security;
create policy notif_read on notifications for select using (user_id = auth.uid());
create policy notif_delete on notifications for delete using (user_id = auth.uid());
revoke all on notifications from anon, authenticated;
grant select, delete on notifications to authenticated;
grant all on notifications to service_role;

create function rupiah(n bigint) returns text language sql immutable as
$$ select case when n < 0 then '-' else '' end || 'Rp' || replace(to_char(abs(n), 'FM999,999,999,999,990'), ',', '.') $$;

create function notify_user(p_user uuid, p_kind text, p_key text, p_title text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce((select (to_jsonb(p) ->> p_kind)::boolean from notification_prefs p where p.user_id = p_user), true) then
    insert into notifications(user_id, kind, title, body, dedupe_key)
    values (p_user, p_kind, p_title, p_body, p_key) on conflict do nothing;
  end if;
end $$;

create function check_budgets() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  act record; plan record; m record; bal bigint;
  today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if new.type <> 'dating' then return new; end if;
  if new.activity_id is not null then
    select a.id, a.name, a.planned_amount planned, a.plan_id,
           (select coalesce(sum(amount),0) from expenses where activity_id = a.id) actual
      into act from date_activities a where a.id = new.activity_id;
    select p.id, p.title,
           coalesce(sum(a.planned_amount),0) planned,
           coalesce(sum((select sum(amount) from expenses e where e.activity_id = a.id)),0) actual
      into plan from date_plans p join date_activities a on a.plan_id = p.id
      where p.id = act.plan_id group by p.id;
  end if;
  select coalesce((select sum(amount) from wallet_contributions where couple_id = new.couple_id),0)
       - coalesce((select sum(amount) from expenses where couple_id = new.couple_id and type = 'dating'),0) into bal;

  for m in select c.user_id, coalesce(p.low_wallet_threshold, 100000) threshold
             from couple_members c left join notification_prefs p on p.user_id = c.user_id
            where c.couple_id = new.couple_id loop
    if new.activity_id is not null then
    if act.planned > 0 then
      if act.actual > act.planned then
        perform notify_user(m.user_id, 'over_budget', 'act-over:'||act.id||':'||act.planned, 'Overbudget 😢',
          act.name||' lebih '||rupiah((act.actual - act.planned)::bigint)||' dari rencana.');
      elsif act.actual * 10 >= act.planned * 8 then
        perform notify_user(m.user_id, 'budget_80', 'act-80:'||act.id||':'||act.planned, 'Budget hampir habis',
          act.name||' sudah terpakai '||rupiah(act.actual::bigint)||' dari '||rupiah(act.planned)||'.');
      end if;
    end if;
    if plan.planned > 0 then
      if plan.actual > plan.planned then
        perform notify_user(m.user_id, 'over_budget', 'plan-over:'||plan.id||':'||plan.planned, 'Total dating overbudget',
          plan.title||' lebih '||rupiah((plan.actual - plan.planned)::bigint)||' dari rencana.');
      elsif plan.actual * 10 >= plan.planned * 8 then
        perform notify_user(m.user_id, 'budget_80', 'plan-80:'||plan.id||':'||plan.planned, 'Total budget hampir habis',
          plan.title||' sudah mencapai 80% dari '||rupiah(plan.planned::bigint)||'.');
      end if;
    end if;
    end if;
    if bal < 0 then
      perform notify_user(m.user_id, 'low_wallet', 'wallet-minus:'||today, 'Saldo Dating Wallet tidak cukup',
        'Saldo sekarang '||rupiah(bal)||'.');
    elsif bal < m.threshold then
      perform notify_user(m.user_id, 'low_wallet', 'wallet-low:'||today, 'Saldo Dating Wallet hampir habis',
        'Sisa '||rupiah(bal)||'.');
    end if;
  end loop;
  return new;
end $$;
create trigger expenses_budget_check after insert or update on expenses
for each row execute function check_budgets();

-- Dipanggil terjadwal. Aman dijalankan berkali-kali karena dedupe_key.
create function enqueue_reminders(p_now timestamptz default now()) returns void
language plpgsql security definer set search_path = public as $$
declare
  local_now timestamp := p_now at time zone 'Asia/Jakarta';
  today date := local_now::date;
  month_start timestamptz := date_trunc('month', local_now) at time zone 'Asia/Jakarta';
  prev_start timestamptz := (date_trunc('month', local_now) - interval '1 month') at time zone 'Asia/Jakarta';
  r record;
begin
  if extract(hour from local_now) < 7 then return; end if;
  for r in
    select p.id, p.title, (p.starts_at at time zone 'Asia/Jakarta') starts, c.user_id,
           coalesce((select sum(planned_amount) from date_activities where plan_id = p.id),0)::bigint planned
    from date_plans p join couple_members c on c.couple_id = p.couple_id
    where p.completed_at is null and (p.starts_at at time zone 'Asia/Jakarta')::date in (today, today + 1)
  loop
    if r.starts::date = today then
      perform notify_user(r.user_id, 'budget_day', 'day:'||r.id||':'||today, 'Hari ini dating 💕',
        r.title||' pukul '||to_char(r.starts,'HH24.MI')||'. Budget '||rupiah(r.planned)||'.');
    else
      perform notify_user(r.user_id, 'date_reminder', 'h1:'||r.id||':'||r.starts::date, 'Besok ada jadwal dating',
        r.title||' pukul '||to_char(r.starts,'HH24.MI')||'.');
    end if;
  end loop;

  if extract(day from local_now) <= 5 then
    for r in select user_id, monthly_target from couple_members m where monthly_target > 0
      and coalesce((select sum(amount) from wallet_contributions w
                    where w.user_id = m.user_id and w.contributed_at >= month_start),0) < monthly_target
    loop
      perform notify_user(r.user_id, 'contribution_reminder', 'contrib:'||to_char(today,'YYYY-MM'),
        'Waktunya isi Dating Wallet', 'Target bulan ini '||rupiah(r.monthly_target)||'.');
    end loop;
    for r in
      select pr.id user_id,
        coalesce(sum(e.amount) filter (where e.type = 'personal' and e.created_by = pr.id),0)::bigint personal,
        coalesce(sum(e.amount) filter (where e.type = 'dating'),0)::bigint dating
      from profiles pr left join couple_members c on c.user_id = pr.id
      join expenses e on ((e.type = 'personal' and e.created_by = pr.id) or (e.type = 'dating' and e.couple_id = c.couple_id))
        and e.spent_at >= prev_start and e.spent_at < month_start
      group by pr.id
    loop
      perform notify_user(r.user_id, 'monthly_summary', 'summary:'||to_char(today,'YYYY-MM'), 'Ringkasan bulan lalu',
        'Personal '||rupiah(r.personal)||', dating '||rupiah(r.dating)||'.');
    end loop;
  end if;
end $$;

-- Hanya untuk server: menautkan nomor WA memakai kode dari aplikasi.
create function link_whatsapp(p_phone text, p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  delete from whatsapp_link_codes where code = upper(p_code) and expires_at > now() returning user_id into uid;
  if uid is null then return null; end if;
  delete from whatsapp_links where phone = p_phone or user_id = uid;
  insert into whatsapp_links(user_id, phone) values (uid, p_phone);
  return (select display_name from profiles where id = uid);
end $$;

revoke execute on function notify_user(uuid,text,text,text,text), check_budgets(), enqueue_reminders(timestamptz),
  link_whatsapp(text,text) from public, anon, authenticated;
grant execute on function enqueue_reminders(timestamptz), link_whatsapp(text,text) to service_role;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table notifications;
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('dating-reminders', '*/15 * * * *', 'select public.enqueue_reminders()');
  end if;
end $$;
