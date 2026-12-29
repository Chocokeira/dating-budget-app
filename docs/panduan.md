---
title: "Panduan Instalasi dan Konfigurasi"
subtitle: "Dating Budget & Expense Tracker for Couples"
---

# Urutan pengerjaan

| Bagian | Wajib? | Fitur yang aktif setelahnya |
|---|---|---|
| 1. Database | Wajib | Kalender, laporan, daftar notifikasi |
| 2. APK | Wajib | Aplikasi versi terbaru |
| 3. Deploy backend | Untuk WhatsApp, link undangan, push | Link undangan |
| 4. WhatsApp dan Gemini | Opsional | Catat lewat teks, struk, voice note |
| 5. Firebase | Opsional | Notifikasi saat aplikasi tertutup |

Aturan penting: jangan pernah mengirim atau menyimpan secret key, token, atau password di kode maupun di chat. Isikan hanya di halaman secret Supabase atau GitHub.

# 1. Database

1. Buka proyek di supabase.com, lalu **SQL Editor**.
2. Jalankan `supabase/migrations/0003_notifications.sql`, lalu `0004_english_notifications.sql`. File 0001 dan 0002 sudah kamu jalankan sebelumnya. Jika 0003 sudah pernah dijalankan, cukup jalankan 0004.
3. Jika muncul galat tentang `pg_cron`, aktifkan dulu di **Database > Extensions**, lalu jalankan ulang file tersebut.

# 2. APK

1. Di GitHub buka **Actions > Build APK Android**, pilih run hijau terbaru pada branch `main`.
2. Unduh artifact `dating-budget-apk`, ekstrak, lalu instal `app-release.apk` di HP.

# 3. Deploy backend (Edge Functions)

1. Di supabase.com buka **Account > Access Tokens**, buat token baru, lalu salin.
2. Di repository GitHub buka **Settings > Secrets and variables > Actions > New repository secret**.
3. Nama: `SUPABASE_ACCESS_TOKEN`. Nilai: token tadi.
4. Buka **Actions > Deploy Edge Functions**, pilih run terakhir, tekan **Re-run all jobs**.
5. Periksa di Supabase, menu **Edge Functions**: harus ada `whatsapp`, `push`, dan `invite`.

Alternatif dari komputer sendiri:

    npx supabase login
    npx supabase functions deploy whatsapp push invite --project-ref ogrkfwlbxuurrkqqjwld --yes

# 4. WhatsApp dan Gemini

## 4.1 Gemini API key

1. Buka aistudio.google.com, pilih **Get API key**, buat key.
2. Catatan privasi: pada paket gratis, isi pesan dapat dipakai Google untuk meningkatkan produknya. Gunakan paket berbayar untuk data pengguna asli.

## 4.2 Meta WhatsApp Cloud API

1. Buka developers.facebook.com, pilih **My Apps > Create App**, lalu pilih kasus penggunaan WhatsApp.
2. Di menu **WhatsApp > API Setup**, catat **Phone number ID**. Untuk uji coba, pakai nomor tes dari Meta dan daftarkan nomor HP-mu sebagai penerima.
3. Di **App settings > Basic**, catat **App Secret**.
4. Token di halaman API Setup hanya berlaku sementara. Untuk token tetap, buat **System User** di Business Settings, beri akses ke aplikasi dan akun WhatsApp, lalu buat token dengan izin `whatsapp_business_messaging`.

Nama menu Meta bisa berubah; ikuti istilah yang paling mirip.

## 4.3 Isi secret di Supabase

Buka **Edge Functions > Secrets**, tambahkan:

| Nama | Isi |
|---|---|
| `WHATSAPP_TOKEN` | Token akses Meta |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone number ID |
| `WHATSAPP_APP_SECRET` | App Secret |
| `WHATSAPP_VERIFY_TOKEN` | Kata acak buatanmu sendiri |
| `GEMINI_API_KEY` | Key dari AI Studio |
| `GEMINI_MODEL` | Opsional, bawaan `gemini-3.5-flash-lite` |
| `GRAPH_VERSION` | Opsional, bawaan `v27.0` |

## 4.4 Pasang webhook

1. Di Meta, **WhatsApp > Configuration > Webhook**.
2. Callback URL: `https://ogrkfwlbxuurrkqqjwld.supabase.co/functions/v1/whatsapp`
3. Verify token: sama persis dengan `WHATSAPP_VERIFY_TOKEN`.
4. Tekan **Verify and save**, lalu berlangganan (subscribe) field **messages**.

## 4.5 Coba

1. Di aplikasi: **Profile & Settings > Connect WhatsApp number** (ikon ⚙️ di Home).
2. Kirim `HUBUNGKAN <kode>` ke nomor bot dari WhatsApp-mu.
3. Kirim `bensin 50rb`, foto struk, dan voice note.

Supaya tombol **Open WhatsApp** muncul, isi `WHATSAPP_BOT_NUMBER` di `mobile/src/config.ts`.

# 5. Firebase (push notification)

Tanpa bagian ini, pengingat jadwal tetap dijadwalkan di HP, dan peringatan budget muncul saat aplikasi aktif.

1. Buka console.firebase.google.com, buat proyek, tambahkan aplikasi Android dengan package `com.chocokeira.datingbudget`.
2. Unduh `google-services.json`. Salin **seluruh isinya** ke GitHub secret `GOOGLE_SERVICES_JSON`.
3. Di Firebase buka **Project settings > Service accounts > Generate new private key**. Salin seluruh isi JSON ke secret Supabase `FCM_SERVICE_ACCOUNT`. File ini rahasia; jangan di-commit.
4. Tambahkan secret Supabase `PUSH_WEBHOOK_SECRET` berisi kata acak panjang.
5. Di Supabase buka **Database > Webhooks**, buat webhook: tabel `notifications`, event **Insert**, tipe HTTP POST ke `https://ogrkfwlbxuurrkqqjwld.supabase.co/functions/v1/push`, dengan header `x-webhook-secret` berisi nilai yang sama.
6. Build ulang APK (**Actions > Build APK Android > Re-run all jobs**), instal, lalu buka aplikasi dan izinkan notifikasi.

# Cara kerja AI dan WhatsApp

1. Meta mengirim pesan ke fungsi `whatsapp`. Fungsi memeriksa tanda tangan agar pengirim palsu ditolak.
2. ID pesan disimpan sehingga kiriman ulang tidak tercatat dua kali.
3. Teks sederhana dibaca dengan aturan biasa. Selain itu dikirim ke Gemini.
4. Nominal dari teks dan suara harus benar-benar ada di ucapanmu. Jika tidak, bot bertanya.
5. Struk disimpan otomatis bila jumlah item, pajak, dan service cocok dengan total. Jika tidak, bot meminta `YA` atau `BATAL`.
6. Catatan yang sama dalam 3 menit juga diminta konfirmasi.

# Pemecahan masalah

| Gejala | Periksa |
|---|---|
| "Database is not set up" | File 0003 dan 0004 sudah dijalankan? |
| Webhook Meta gagal diverifikasi | Fungsi sudah ter-deploy dan verify token sama |
| Bot diam | Edge Functions > whatsapp > Logs |
| "Maaf, ada gangguan" | Log: biasanya key Gemini, nama model, atau token Meta |
| Aplikasi tidak bisa dipakai setelah lama | Proyek Supabase gratis dijeda; buka dasbor dan aktifkan lagi |
