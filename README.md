# Dating Budget & Expense Tracker for Couples

Fitur: akun dan Couple Code/link undangan, transaksi, beranda kalender dengan total per tanggal, target saving dan limit, budget planner, Dating Wallet, laporan + PDF, notifikasi, chat pencatat pengeluaran di dalam aplikasi (teks, struk, suara).
Konfigurasi layanan luar ada di **docs/panduan.md**.

## Struktur folder
- mobile/               : aplikasi Android (Expo + TypeScript)
- supabase/migrations/  : skema, aturan keamanan, notifikasi
- supabase/functions/   : backend AI, push, undangan
- supabase/tests/       : tes database dan backend
- docs/                 : panduan dan relasi database
- .github/workflows/    : tes, build APK, deploy backend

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
