# Navbot — Contoh Notifications (Sonner)

Contoh notification opsional memakai adapter Sonner. Sonner adalah **optional peer dependency**: aplikasi host menginstalnya sendiri dan merender `<Toaster />`.

```bash
# dari root Navbot: build package dulu
cd ../..
npm install
npm run build

# lalu jalankan contoh
cd examples/notifications
npm install
npm run dev
```

`createSonnerNotificationAdapter(toast)` memetakan `success` / `error` / `warning` / `info` dengan durasi default 4000 ms. Tanpa adapter, Navbot memakai no-op adapter dan tetap berjalan.
