\set ON_ERROR_STOP on
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a','a@x.id','{"display_name":"A"}'),
 ('00000000-0000-0000-0000-00000000000b','b@x.id','{"display_name":"B"}'),
 ('00000000-0000-0000-0000-00000000000c','c@x.id','{"display_name":"C"}');

-- helper tes
create function expect_error(q text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK ditolak: %', sqlerrm; return; end;
  raise exception 'GAGAL, seharusnya ditolak: %', q;
end $$;
grant execute on function expect_error(text) to authenticated, anon;
create function check_eq(label text, got bigint, want bigint) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'GAGAL %: % <> %', label, got, want; end if;
  raise notice 'OK %', label;
end $$;
grant execute on function check_eq(text,bigint,bigint) to authenticated;
create table t(code text, plan uuid, act uuid); grant all on t to authenticated;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into t(code) select create_couple();
select expect_error($$select create_couple()$$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select join_couple((select lower(code) from t)) is not null;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select expect_error(format('select join_couple(%L)', (select code from t)));

-- Kontribusi 300rb + 500rb, lalu dating 150rb
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into wallet_contributions(couple_id, amount) values (current_couple_id(), 300000);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into wallet_contributions(couple_id, amount) values (current_couple_id(), 500000);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into expenses(type, couple_id, name, amount, client_request_id)
  values ('dating', current_couple_id(), 'Makan', 150000, '11111111-1111-1111-1111-111111111111');
select check_eq('saldo 800rb-150rb', (select balance from wallet_balances), 650000);
select expect_error($$insert into expenses(type,couple_id,name,amount,client_request_id) values ('dating',current_couple_id(),'Makan',150000,'11111111-1111-1111-1111-111111111111')$$);
insert into expenses(type, name, amount) values ('personal','Bensin',50000);
select check_eq('personal tidak mengurangi saldo', (select balance from wallet_balances), 650000);

-- Pasangan melihat dating, tidak melihat personal
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select check_eq('B hanya melihat 1 transaksi dating', (select count(*) from expenses), 1);
select expect_error($$update expenses set type='personal', couple_id=null$$);
update expenses set amount = 200000;
select check_eq('saldo setelah edit', (select balance from wallet_balances), 600000);
delete from expenses;
select check_eq('saldo setelah hapus', (select balance from wallet_balances), 800000);

-- Orang luar tidak melihat apa pun dan tidak bisa menyusup
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select check_eq('C tidak melihat transaksi', (select count(*) from expenses), 0);
select check_eq('C tidak melihat kontribusi', (select count(*) from wallet_contributions), 0);
select check_eq('C tidak melihat saldo', (select count(*) from wallet_balances), 0);
select check_eq('C hanya melihat profilnya', (select count(*) from profiles), 1);
reset role;
create table leak(id uuid); insert into leak select id from couples; grant select on leak to authenticated;
set role authenticated;
select expect_error($$insert into expenses(type,couple_id,name,amount) select 'dating',id,'x',1 from leak$$);
select expect_error($$insert into wallet_contributions(couple_id,amount) select id,1 from leak$$);
select expect_error($$insert into couple_members(user_id,couple_id) select auth.uid(),id from leak$$);
select expect_error($$select * from whatsapp_inbox$$);

-- Planned vs actual
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
with p as (insert into date_plans(couple_id,title,starts_at) values (current_couple_id(),'Malam Minggu',now()) returning id)
update t set plan = p.id from p;
with a as (insert into date_activities(plan_id,name,planned_amount) select plan,'Dinner',100000 from t returning id)
update t set act = a.id from a;
insert into expenses(type,couple_id,name,amount,activity_id) select 'dating',current_couple_id(),'Dinner',120000,act from t;
select check_eq('overbudget -20rb', (select remaining from activity_budgets), -20000);
select expect_error($$insert into expenses(type,name,amount) values ('personal','nol',0)$$);

set role anon;
select expect_error($$select * from expenses$$);
select expect_error($$select create_couple()$$);
reset role;
-- Notifikasi
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into date_plans(id,couple_id,title,starts_at) values ('22222222-2222-2222-2222-222222222222',current_couple_id(),'Hapus',now() + interval '9 days')
  on conflict (id) do update set title = excluded.title;
insert into date_activities(id,plan_id,name,planned_amount) values ('33333333-3333-3333-3333-333333333333','22222222-2222-2222-2222-222222222222','x',1000)
  on conflict (id) do update set name = excluded.name;
insert into expenses(type,couple_id,name,amount,activity_id) values ('dating',current_couple_id(),'x',500,'33333333-3333-3333-3333-333333333333');
delete from date_plans where id = '22222222-2222-2222-2222-222222222222';
select check_eq('hapus rencana tidak menghapus transaksi', (select count(*) from expenses where name='x' and activity_id is null), 1);
select check_eq('overbudget aktivitas + total', (select count(*) from notifications where kind='over_budget'), 2);
select expect_error($$select notify_user(auth.uid(),'over_budget','x','x','x')$$);
select expect_error($$select link_whatsapp('62','x')$$);
select expect_error($$select enqueue_reminders()$$);
reset role;
select enqueue_reminders(((now() at time zone 'Asia/Jakarta')::date + time '10:00') at time zone 'Asia/Jakarta');
select enqueue_reminders(((now() at time zone 'Asia/Jakarta')::date + time '10:00') at time zone 'Asia/Jakarta');
select check_eq('pengingat hari H sekali per orang', (select count(*) from notifications where kind='budget_day'), 2);
select enqueue_reminders((date_trunc('month', now()) + interval '1 month 1 day 10 hours'));
select check_eq('ringkasan bulanan', (select count(*) from notifications where kind='monthly_summary'), 2);
set role authenticated;
select create_whatsapp_link_code() is not null;
reset role;
select check_eq('tautkan WA', (select count(*) from (select link_whatsapp('628111', code) n from whatsapp_link_codes) x where n is not null), 1);
select check_eq('kode WA sekali pakai', (select count(*) from whatsapp_link_codes), 0);
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select set_couple_goals(1000000, 500000);
select check_eq('target tersimpan untuk pasangan', (select savings_goal + dating_limit from couples), 1500000);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select set_couple_goals(1, 1);
reset role;
select check_eq('orang luar tidak bisa mengubah target', (select sum(savings_goal)::bigint from couples), 1000000);
-- Dua orang yang sama-sama sudah membuat kode tetap bisa bergabung
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000d','d@x.id','{"display_name":"D"}'),
 ('00000000-0000-0000-0000-00000000000e','e@x.id','{"display_name":"E"}');
create table solo(who text, id uuid, code text); grant all on solo to authenticated;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
insert into solo(who, code) select 'd', create_couple();
update solo set id = current_couple_id() where who = 'd';
-- D belum pernah top-up: pengeluaran dating tidak memicu peringatan saldo
insert into expenses(type,couple_id,name,amount) values ('dating',current_couple_id(),'awal',1000);
select check_eq('tanpa top-up tidak ada notifikasi saldo', (select count(*) from notifications where kind='low_wallet'), 0);
select expect_error(format('select join_couple(%L)', (select code from solo where who='d')));
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
insert into solo(who, code) select 'e', create_couple();
update solo set id = current_couple_id() where who = 'e';
select set_couple_goals(700000, 300000);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
insert into wallet_contributions(couple_id, amount) values (current_couple_id(), 50000);
insert into date_plans(couple_id,title,starts_at) values (current_couple_id(),'Solo',now());
select join_couple((select code from solo where who='e')) is not null;
select check_eq('data lama ikut pindah', (select count(*) from expenses where name='awal') + (select count(*) from date_plans where title='Solo') + (select count(*) from wallet_contributions), 3);
select check_eq('target pasangan baru dipertahankan', (select savings_goal + dating_limit from couples), 1000000);
select check_eq('berdua', (select count(*) from couple_members), 2);
insert into expenses(type,couple_id,name,amount) values ('dating',current_couple_id(),'lagi',1000);
select check_eq('saldo rendah setelah top-up diberitahukan', (select count(*) from notifications where kind='low_wallet'), 1);
-- Yang sudah berpasangan tidak bisa pindah
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into solo(who, code) select 'c', create_couple();
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select expect_error(format('select join_couple(%L)', (select code from solo where who='c')));
reset role;
select check_eq('couple lama terhapus', (select count(*) from couples where id in (select id from solo where who='d')), 0);
-- Putus, sambung lagi, dan pasangan baru
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
insert into expenses(type,couple_id,name,amount) values ('dating',current_couple_id(),'milik e',2000);
update solo set id = current_couple_id(), code = (select code from couples) where who = 'e';
select leave_couple();
select check_eq('yang keluar tidak melihat riwayat dating', (select count(*) from expenses), 0);
select expect_error(format('select join_couple(%L)', (select code from solo where who='e')));
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select check_eq('yang tinggal tetap punya riwayat', (select count(*) from expenses where type='dating'), 3);
update expenses set name = 'milik e diubah' where name = 'milik e';
select check_eq('riwayat pasangan lama bisa diubah', (select count(*) from expenses where name='milik e diubah'), 1);
select expect_error('select leave_couple()');
update solo set code = (select code from couples) where who = 'd';
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select join_couple((select code from solo where who='d')) is not null;
select check_eq('sambung lagi: riwayat kembali', (select count(*) from expenses where type='dating'), 3);
select leave_couple();
reset role;
insert into auth.users values ('00000000-0000-0000-0000-00000000000f','f@x.id','{"display_name":"F"}');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
update solo set code = (select code from couples) where who = 'd';
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select join_couple((select code from solo where who='d')) is not null;
select check_eq('pasangan baru tidak melihat riwayat lama', (select count(*) from expenses) + (select count(*) from date_plans) + (select count(*) from wallet_contributions), 0);
select check_eq('pasangan baru berdua', (select count(*) from couple_members), 2);
reset role;
-- Gender dan Places (d dan f sekarang berpasangan)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
update profiles set gender = 'female' where id = auth.uid();
update profiles set gender = 'male' where id = '00000000-0000-0000-0000-00000000000f';
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select check_eq('gender pasangan terbaca, hanya milik sendiri yang bisa diubah', (select count(*) from profiles where gender = 'female'), 1);
select check_eq('gender pasangan tidak bisa diubah', (select count(*) from profiles where gender = 'male'), 0);
reset role; delete from places_seed; delete from places; delete from place_categories; set role authenticated;
select init_places();
select init_places();
select check_eq('daftar awal tepat sekali', (select count(*) from places), 41);
select check_eq('tiga kategori', (select count(*) from place_categories), 3);
select check_eq('sudah dikunjungi', (select count(*) from places where rating is not null), 19);
select check_eq('rating persis', (select (rating*10)::int from places where name='Ayam penyet Pasti Mantap'), 83);
select expect_error('update places set rating = 11');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select check_eq('pasangan melihat daftar yang sama', (select count(*) from places), 41);
update places set rating = 8.4 where name = 'Podomoro';
update places set note = 'Menu favorit' where name = 'Podomoro';
select check_eq('catatan tersimpan', (select count(*) from places where note = 'Menu favorit'), 1);
select expect_error('update places set note = repeat(''x'', 121)');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select check_eq('orang luar tidak melihat Places', (select count(*) from places) + (select count(*) from place_categories), 0);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select check_eq('perubahan pasangan terlihat', (select count(*) from places where rating = 8.4), 1);
select leave_couple();
select check_eq('setelah keluar Places tidak terlihat', (select count(*) from places), 0);
reset role;
-- Gabung ruang: kategori bernama sama digabung, tempat kembar tidak digandakan
insert into auth.users values
 ('00000000-0000-0000-0000-000000000010','g@x.id','{"display_name":"G","gender":"male"}'),
 ('00000000-0000-0000-0000-000000000011','h@x.id','{"display_name":"H"}');
select check_eq('gender saat daftar tersimpan', (select count(*) from profiles where id='00000000-0000-0000-0000-000000000010' and gender='male'), 1);
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000010';
select create_couple() is not null;
select init_places();
insert into places(couple_id, category_id, name, rating) select current_couple_id(), id, 'Kembar', 7 from place_categories where name='Makan';
insert into places(couple_id, category_id, name) select current_couple_id(), id, 'Punya G' from place_categories where name='Cafe';
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';
select create_couple() is not null;
select init_places();
insert into places(couple_id, category_id, name) select current_couple_id(), id, 'kembar' from place_categories where name='Makan';
reset role;
update solo set code = (select c.code from couples c join couple_members m on m.couple_id = c.id where m.user_id = '00000000-0000-0000-0000-000000000011') where who = 'd';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000010';
select join_couple((select code from solo where who='d')) is not null;
select check_eq('tempat tergabung tanpa kembar', (select count(*) from places), 2);
select check_eq('rating dipertahankan', (select count(*) from places where lower(name)='kembar' and rating = 7), 1);
select check_eq('kategori tidak dobel', (select count(*) from place_categories), 3);
reset role;
\echo SEMUA TES LULUS
