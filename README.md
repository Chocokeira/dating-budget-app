# Dating Budget & Expense Tracker for Couples

Sudah ada: database, login/daftar, Couple Code, transaksi (tambah, ubah, hapus, cari, filter), dashboard, Dating Wallet dasar.
Belum ada: kalender & budget planner, laporan & PDF, notifikasi, WhatsApp & AI, invitation link.

## Struktur folder
- supabase/migrations/0001_schema.sql : tabel dan relasi
- supabase/migrations/0002_logic.sql  : fungsi, trigger, Row Level Security, view saldo
- supabase/tests/                     : tes aturan privasi dan saldo
- docs/database.md                    : diagram relasi

## Pasang di Supabase
1. Buat akun di https://supabase.com lalu "New project" (region Singapore).
2. Buka SQL Editor, jalankan isi 0001_schema.sql, lalu 0002_logic.sql (urutan penting).
3. Jangan jalankan file di folder tests pada Supabase; itu khusus PostgreSQL lokal yang kosong.

## Ambil APK
1. Di GitHub buka tab **Actions**, pilih run "Build APK Android" terbaru yang hijau.
2. Unduh artifact `dating-budget-apk`, ekstrak, pindahkan `app-release.apk` ke HP, lalu instal.

APK ini ditandatangani dengan debug keystore bawaan: cukup untuk uji coba, bukan untuk Play Store.

## Menjalankan aplikasi di komputer
    cd mobile && npm install && npm run android

## Tes aplikasi
    cd mobile && npm run typecheck && npm test

## Tes database lokal
    DATABASE_URL=postgres://user@host/db_kosong bash supabase/tests/run.sh
