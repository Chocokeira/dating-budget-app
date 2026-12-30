-- Target bersama pasangan: saldo tabungan yang dikejar dan batas pengeluaran dating bulanan.
alter table couples add column savings_goal bigint not null default 0 check (savings_goal >= 0);
alter table couples add column dating_limit bigint not null default 0 check (dating_limit >= 0);

create function set_couple_goals(p_savings bigint, p_limit bigint) returns void
language sql security definer set search_path = public as
$$ update couples set savings_goal = p_savings, dating_limit = p_limit where id = current_couple_id() $$;
revoke execute on function set_couple_goals(bigint, bigint) from public, anon;
grant execute on function set_couple_goals(bigint, bigint) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table couples;
  end if;
end $$;
