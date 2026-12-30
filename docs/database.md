# Relasi database

```mermaid
erDiagram
  profiles ||--o| couple_members : bergabung
  couples ||--|{ couple_members : "maksimal 2"
  profiles ||--o{ expenses : mencatat
  couples ||--o{ expenses : "dating saja"
  couples ||--o{ wallet_contributions : menerima
  profiles ||--o{ wallet_contributions : menyetor
  couples ||--o{ date_plans : merencanakan
  date_plans ||--o{ date_activities : berisi
  date_activities ||--o{ expenses : realisasi
  profiles ||--|| notification_prefs : mengatur
  profiles ||--o{ device_tokens : "HP untuk push"
```

Saldo wallet = total kontribusi - total pengeluaran dating (view `wallet_balances`).
Target saving dan limit dating tersimpan di `couples`; limit pribadi di data akun. Tabel `whatsapp_*` dari versi lama tidak dipakai lagi.
`monthly_target` = rencana setoran per bulan; `wallet_contributions` = uang yang benar-benar disetor.
