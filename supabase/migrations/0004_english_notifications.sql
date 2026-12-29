-- Teks notifikasi dalam bahasa Inggris (logikanya sama dengan 0003).
create or replace function check_budgets() returns trigger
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
        perform notify_user(m.user_id, 'over_budget', 'act-over:'||act.id||':'||act.planned, 'Over budget 😢',
          act.name||' is over plan by '||rupiah((act.actual - act.planned)::bigint)||'.');
      elsif act.actual * 10 >= act.planned * 8 then
        perform notify_user(m.user_id, 'budget_80', 'act-80:'||act.id||':'||act.planned, 'Budget almost used up',
          act.name||' has used '||rupiah(act.actual::bigint)||' of '||rupiah(act.planned)||'.');
      end if;
    end if;
    if plan.planned > 0 then
      if plan.actual > plan.planned then
        perform notify_user(m.user_id, 'over_budget', 'plan-over:'||plan.id||':'||plan.planned, 'Date is over budget',
          plan.title||' is over plan by '||rupiah((plan.actual - plan.planned)::bigint)||'.');
      elsif plan.actual * 10 >= plan.planned * 8 then
        perform notify_user(m.user_id, 'budget_80', 'plan-80:'||plan.id||':'||plan.planned, 'Total budget almost used up',
          plan.title||' has reached 80% of '||rupiah(plan.planned::bigint)||'.');
      end if;
    end if;
    end if;
    if bal < 0 then
      perform notify_user(m.user_id, 'low_wallet', 'wallet-minus:'||today, 'Dating Wallet balance is not enough',
        'Current balance '||rupiah(bal)||'.');
    elsif bal < m.threshold then
      perform notify_user(m.user_id, 'low_wallet', 'wallet-low:'||today, 'Dating Wallet is running low',
        'Remaining '||rupiah(bal)||'.');
    end if;
  end loop;
  return new;
end $$;

create or replace function enqueue_reminders(p_now timestamptz default now()) returns void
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
      perform notify_user(r.user_id, 'budget_day', 'day:'||r.id||':'||today, 'Date day 💕',
        r.title||' at '||to_char(r.starts,'HH24.MI')||'. Budget '||rupiah(r.planned)||'.');
    else
      perform notify_user(r.user_id, 'date_reminder', 'h1:'||r.id||':'||r.starts::date, 'You have a date tomorrow',
        r.title||' at '||to_char(r.starts,'HH24.MI')||'.');
    end if;
  end loop;

  if extract(day from local_now) <= 5 then
    for r in select user_id, monthly_target from couple_members m where monthly_target > 0
      and coalesce((select sum(amount) from wallet_contributions w
                    where w.user_id = m.user_id and w.contributed_at >= month_start),0) < monthly_target
    loop
      perform notify_user(r.user_id, 'contribution_reminder', 'contrib:'||to_char(today,'YYYY-MM'),
        'Time to top up your Dating Wallet', 'This month''s target is '||rupiah(r.monthly_target)||'.');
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
      perform notify_user(r.user_id, 'monthly_summary', 'summary:'||to_char(today,'YYYY-MM'), 'Last month''s summary',
        'Personal '||rupiah(r.personal)||', dating '||rupiah(r.dating)||'.');
    end loop;
  end if;
end $$;
