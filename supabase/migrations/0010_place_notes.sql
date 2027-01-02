-- Catatan singkat untuk tiap tempat (dipakai berdua). Aman dijalankan lebih dari sekali.
alter table places add column if not exists note text check (length(note) <= 120);
select 'OK' as hasil;
