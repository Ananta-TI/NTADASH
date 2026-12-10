# Horalo — Next.js + Tailwind

Port penuh dashboard **Horalo** (time tracking, absensi, karyawan, proyek, tugas, kantor, cuti, laporan, pengaturan) ke **Next.js 16 (App Router)** dan **Tailwind CSS v4**.

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # build produksi
npm start
```

## Struktur

```
src/
  app/
    layout.tsx               # font (Urbanist/Oswald), StoreProvider, skrip anti-flash tema
    page.tsx                 # redirect ke /dashboard
    (app)/layout.tsx         # AppShell: sidebar + topbar + dialog global
    (app)/<seksi>/layout.tsx # judul seksi + tab
    (app)/<seksi>/<halaman>/page.tsx
    (app)/employees/directory/[id]  # drawer detail karyawan
    (app)/projects/all/[id]         # drawer detail proyek
  features/        # komponen halaman per seksi (client components)
  components/ui    # Card, Button, Badge, Avatar, Modal, Drawer, Table, Segmented, dll.
  components/shell # Sidebar, Topbar, Dialogs (cari ⌘K, log time, cuti, task, proyek, ...)
  components/charts.tsx  # bar bertumpuk, gauge, area chart (tanpa library)
  lib/data/*       # data demo deterministik (orang, proyek, tugas, cuti, kantor, entri waktu)
  lib/store.tsx    # state client + persist ke localStorage + penerapan tema
  app/globals.css  # design token (light/dark) dipetakan ke tema Tailwind v4
```

## Catatan

- Semua data adalah data demo; perubahan (log time, pindah task, approve cuti, booking meja/ruang, tampilan) disimpan di `localStorage`. **Settings → Data → Reset** mengembalikan ke awal.
- Jam demo dibekukan di Kamis, 3 Desember 2026 pukul 15:42; timer berjalan secara live.
- Tema: light/dark/system, 5 palet + warna kustom, latar, ukuran teks, glow, font judul, solid/glass, roundness, density, focus ring, motion — semuanya di **Settings → Appearance**.
