-- Orang yang sudah terlanjur membuat Couple Code (tapi belum punya pasangan) tetap bisa join kode pasangan.
create or replace function join_couple(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare target uuid; mine uuid;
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

  if mine is null then
    insert into couple_members(user_id, couple_id) values (auth.uid(), target);
  else
    -- pindahkan data lama supaya tidak hilang; anggota dulu, karena trigger expenses mengecek keanggotaan
    update couple_members set couple_id = target where user_id = auth.uid();
    update date_plans set couple_id = target where couple_id = mine;
    update wallet_contributions set couple_id = target where couple_id = mine;
    update expenses set couple_id = target where couple_id = mine;
    update couples t set
      savings_goal = case when t.savings_goal = 0 then o.savings_goal else t.savings_goal end,
      dating_limit = case when t.dating_limit = 0 then o.dating_limit else t.dating_limit end
      from couples o where t.id = target and o.id = mine;
    delete from couples where id = mine;
  end if;
  return target;
end $$;
