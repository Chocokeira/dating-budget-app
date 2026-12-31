-- Perbaikan: notifikasi saldo Wallet tidak muncul jika belum pernah top-up.
create or replace function check_budgets() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  act record; plan record; m record; bal bigint; has_funds boolean;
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

  has_funds := exists (select 1 from wallet_contributions where couple_id = new.couple_id);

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
    -- Ingatkan soal saldo hanya jika pasangan ini memang memakai Wallet (pernah top-up).
    if has_funds and bal < 0 then
      perform notify_user(m.user_id, 'low_wallet', 'wallet-minus:'||today, 'Dating Wallet balance is not enough',
        'Current balance '||rupiah(bal)||'.');
    elsif has_funds and bal < m.threshold then
      perform notify_user(m.user_id, 'low_wallet', 'wallet-low:'||today, 'Dating Wallet is running low',
        'Remaining '||rupiah(bal)||'.');
    end if;
  end loop;
  return new;
end $$;
