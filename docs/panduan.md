---
title: "Panduan Instalasi dan Konfigurasi"
subtitle: "Dating Budget & Expense Tracker for Couples"
---

# Urutan pengerjaan

| Bagian | Wajib? | Fitur yang aktif setelahnya |
|---|---|---|
| 1. Database | Wajib | Target (saving dan limit), laporan, daftar notifikasi |
| 2. APK | Wajib | Kalender, chat pencatat pengeluaran |
| 3. Deploy backend | Untuk AI, link undangan, push | Link undangan |
| 4. Gemini | Opsional | Chat paham kalimat bebas, foto struk, voice note |
| 5. Firebase | Opsional | Notifikasi saat aplikasi tertutup |

Aturan penting: jangan pernah mengirim atau menyimpan secret key, token, atau password di kode maupun di chat. Isikan hanya di halaman secret Supabase atau GitHub.

# 1. Database

1. Buka proyek di supabase.com, lalu **SQL Editor**.
2. Jalankan berurutan file berikut dari folder `supabase/migrations`, dan lewati yang sudah pernah kamu jalankan:
    - `0003_notifications.sql`
    - `0004_english_notifications.sql`
    - `0005_goals.sql` (wajib sejak versi 2.0)
    - `0006_join_from_solo.sql` (wajib agar pengguna yang sudah memakai mode solo bisa bergabung dengan pasangan)
    - `0007_wallet_notif_only_if_used.sql` (notifikasi saldo menipis hanya muncul jika wallet dipakai)
    - `0008_disconnect_partner.sql` (putus dan sambung pasangan)
3. Jika muncul galat tentang `pg_cron`, aktifkan dulu di **Database > Extensions**, lalu jalankan ulang file tersebut.

# 2. APK

1. Di GitHub buka **Actions > Build APK Android**, pilih run hijau terbaru pada branch `main`.
2. Unduh artifact `dating-budget-apk`, ekstrak, lalu instal `app-release.apk` di HP.

# 3. Deploy backend (Edge Functions)

1. Di supabase.com buka **Account > Access Tokens**, buat token baru, lalu salin.
2. Di repository GitHub buka **Settings > Secrets and variables > Actions > New repository secret**.
3. Nama: `SUPABASE_ACCESS_TOKEN`. Nilai: token tadi.
4. Buka **Actions > Deploy Edge Functions**, pilih run terakhir, tekan **Re-run all jobs**.
5. Periksa di Supabase, menu **Edge Functions**: harus ada `ai`, `push`, dan `invite`. Fungsi `whatsapp` dari versi lama sudah tidak dipakai dan boleh dihapus.

Alternatif dari komputer sendiri:

    npx supabase login
    npx supabase functions deploy ai push invite --project-ref ogrkfwlbxuurrkqqjwld --yes

# 4. Gemini (AI untuk chat)

Tanpa bagian ini, chat tetap bisa mencatat kalimat singkat seperti `coffee 25k` atau `bensin 50rb`.

1. Buka aistudio.google.com, pilih **Get API key**, buat key.
2. Di Supabase buka **Edge Functions > Secrets**, tambahkan `GEMINI_API_KEY` berisi key tadi. Opsional: `GEMINI_MODEL` (bawaan `gemini-3.5-flash-lite`).
3. Buka tab **Chat** di aplikasi, lalu coba kalimat bebas, foto struk (tombol klip), dan voice note (tombol mikrofon, lalu **Send**).

Catatan privasi: pada paket gratis, isi pesan, foto, dan suara dapat dipakai Google untuk meningkatkan produknya. Gunakan paket berbayar untuk data pengguna asli.

# 5. Firebase (push notification)

Tanpa bagian ini, pengingat jadwal tetap dijadwalkan di HP, dan peringatan budget muncul saat aplikasi aktif.

1. Buka console.firebase.google.com, buat proyek, tambahkan aplikasi Android dengan package `com.chocokeira.datingbudget`.
2. Unduh `google-services.json`. Salin **seluruh isinya** ke GitHub secret `GOOGLE_SERVICES_JSON`.
3. Di Firebase buka **Project settings > Service accounts > Generate new private key**. Salin seluruh isi JSON ke secret Supabase `FCM_SERVICE_ACCOUNT`. File ini rahasia; jangan di-commit.
4. Tambahkan secret Supabase `PUSH_WEBHOOK_SECRET` berisi kata acak panjang.
5. Di Supabase buka **Database > Webhooks**, buat webhook: tabel `notifications`, event **Insert**, tipe HTTP POST ke `https://ogrkfwlbxuurrkqqjwld.supabase.co/functions/v1/push`, dengan header `x-webhook-secret` berisi nilai yang sama.
6. Build ulang APK (**Actions > Build APK Android > Re-run all jobs**), instal, lalu buka aplikasi dan izinkan notifikasi.

# Lupa password

1. Di Supabase buka **Authentication > URL Configuration**, pada **Redirect URLs** tekan **Add URL**, isi `datingbudget://reset`, lalu simpan.
2. Email bawaan Supabase hanya terkirim ke anggota tim proyek, maksimal 2 email per jam. Agar pasangan atau pengguna lain juga menerima email, pasang SMTP sendiri di **Authentication > Emails > SMTP Settings**. Contoh Gmail:
    - Host `smtp.gmail.com`, port `465`.
    - Username: alamat Gmail kamu.
    - Password: **App Password** dari akun Google (butuh verifikasi dua langkah). Isikan hanya di halaman itu.
    - Sender email: alamat Gmail yang sama.
3. Di aplikasi tekan **Forgot password?**, lalu buka link di email **pada HP yang sama**, dalam 1 jam.

# Putus dan sambung pasangan

- **Profile > Partner > Disconnect**. Yang keluar tidak lagi melihat pengeluaran bersama, rencana, dan wallet. Yang tinggal tetap menyimpannya dan mendapat Couple Code baru.
- Untuk menyambung lagi, masukkan Couple Code baru tersebut. Riwayat bersama muncul kembali.
- Pasangan baru selalu mulai dari data bersama yang kosong.

# Peta menu

| Menu | Isi |
|---|---|
| Home | Kalender pengeluaran, target, rencana date, tombol **Add expense**, notifikasi (ikon lonceng) |
| Reports | Ringkasan per hari, minggu, bulan, tahun; grafik; ekspor PDF |
| Chat | Catat pengeluaran lewat teks, struk, atau suara |
| Wallet | Saldo virtual Dating Wallet dan setoran |
| Profile | Account, Partner, Targets, Appearance (tema), Notifications, Sign out |

# Cara kerja chat dan AI

1. Kalimat sederhana dibaca di HP dengan aturan biasa, tanpa AI.
2. Kalimat lain, foto, dan suara dikirim ke fungsi `ai`. Hanya pengguna yang sudah masuk yang bisa memanggilnya, dan key Gemini tetap di server.
3. Nominal dari teks dan suara harus benar-benar ada di ucapanmu. Jika tidak, chat bertanya.
4. Struk disimpan otomatis bila jumlah item, pajak, dan service cocok dengan total. Jika tidak, chat meminta konfirmasi.
5. Catatan yang sama dalam 3 menit juga diminta konfirmasi.
6. Riwayat chat hanya disimpan di HP.

# Pemecahan masalah

| Gejala | Periksa |
|---|---|
| "Database is not set up" | File 0003 sampai 0008 sudah dijalankan? |
| Target tidak bisa disimpan | File 0005 sudah dijalankan? |
| Kode pasangan ditolak untuk pengguna solo | File 0006 sudah dijalankan? |
| Chat bilang AI belum disiapkan | Fungsi `ai` sudah ter-deploy dan `GEMINI_API_KEY` sudah diisi |
| "The AI had a problem" | Edge Functions > ai > Logs (biasanya key atau nama model) |
| Kamera atau mikrofon tidak jalan | Izinkan di pengaturan aplikasi pada HP |
| Aplikasi tidak bisa dipakai setelah lama | Proyek Supabase gratis dijeda; buka dasbor dan aktifkan lagi |
