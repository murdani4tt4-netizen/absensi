# 📱 AbsensiKu Pro

Sistem Absensi Modern dengan Kamera · QR Code · GPS · Device ID

## ✨ Fitur Utama

- **📸 Absen via Kamera** — Selfie wajah, upload ke Supabase Storage
- **📲 Scan QR Code** — QR unik per karyawan dengan validasi hash
- **📍 GPS Validasi** — Radius absen dari koordinat kantor (Haversine)
- **🔒 Device ID** — Anti titip absen, fingerprint unik per browser
- **👥 Manajemen Karyawan** — CRUD, import Excel, kartu QR PDF
- **📊 Dashboard Real-time** — Supabase Realtime subscription
- **📋 Laporan** — Export Excel & PDF, rekap per karyawan
- **🗓 Izin & Cuti** — Workflow approval, 5 jenis izin
- **🔔 Notifikasi** — Push notification browser
- **🔑 Sistem Lisensi** — Starter/Pro/Enterprise, validasi tiap 5 menit
- **📱 PWA** — Bisa diinstall di HP seperti aplikasi native

## 🚀 Cara Install & Jalankan

### 1. Clone & Install Dependencies

```bash
cd absensiKu-pro
npm install
```

### 2. Setup Environment

```bash
cp .env.example .env
```

Edit `.env`:
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_OWNER_PASSWORD=password_rahasia_anda
```

### 3. Setup Database Supabase

1. Buat project baru di [supabase.com](https://supabase.com)
2. Buka **SQL Editor**
3. Copy isi `SUPABASE_SCHEMA.sql` dan jalankan
4. Buka **Storage** → buat bucket `attendance-photos` (public)

### 4. Buat Lisensi Pertama

Di Supabase SQL Editor, jalankan:
```sql
INSERT INTO licenses (id, license_key, company_name, buyer_email, tier, max_employees, expires_at)
VALUES ('lic_001', 'ABSN-PRO-2026-XXXXX-YYYYY', 'PT Nama Anda', 'email@anda.com', 'pro', 100, NOW() + INTERVAL '1 year');
```

### 5. Jalankan Dev Server

```bash
npm run dev
```

Buka `http://localhost:5173`, masukkan kode lisensi saat diminta.

## 🌐 Deploy ke Vercel

```bash
npm run build
vercel deploy --prod
```

> ⚠️ **Penting**: Kamera & GPS HANYA berfungsi di HTTPS. Vercel otomatis menyediakan HTTPS.

## 📁 Struktur Folder

```
src/
├── components/
│   ├── Camera.tsx          — Kamera selfie dengan MediaDevices API
│   ├── QRScanner.tsx       — Scanner QR dengan html5-qrcode
│   ├── GPSLocator.tsx      — GPS + Haversine + Reverse Geocoding
│   ├── DeviceCheck.tsx     — Verifikasi device fingerprint
│   ├── LicenseGuard.tsx    — Proteksi akses berdasarkan lisensi
│   └── Layout.tsx          — Sidebar + topbar layout
├── pages/
│   ├── ActivateLicense.tsx — Halaman aktivasi lisensi
│   ├── Dashboard.tsx       — Statistik + realtime + chart
│   ├── Attendance.tsx      — Proses absensi multi-metode
│   ├── Employees.tsx       — CRUD karyawan + QR card
│   ├── Reports.tsx         — Laporan + export Excel/PDF
│   ├── Leaves.tsx          — Izin & cuti + approval
│   ├── Notifications.tsx   — Push notification
│   ├── Settings.tsx        — Pengaturan perusahaan & GPS
│   └── LicenseManager.tsx  — Buat/cabut/kelola lisensi
├── lib/
│   ├── supabase.ts         — Supabase client
│   ├── deviceFingerprint.ts — Device ID generator
│   ├── gps.ts             — GPS utilities + Haversine
│   ├── qr.ts              — QR generate & validate
│   ├── license.ts         — Sistem lisensi
│   └── export.ts          — Export Excel & PDF
├── store/
│   └── index.ts           — Zustand global state
└── types/
    └── index.ts           — TypeScript interfaces
```

## 💰 Tier Harga

| Tier | Max Karyawan | Harga/Tahun |
|------|-------------|-------------|
| Starter | 25 | Rp 499.000 |
| Professional | 100 | Rp 999.000 |
| Enterprise | Tidak terbatas | Rp 2.499.000 |

## 📝 Tech Stack

- **React 18** + TypeScript + Vite
- **Tailwind CSS v3**
- **Supabase** (PostgreSQL + Auth + Storage + Realtime)
- **PWA** (Vite PWA Plugin)
- **html5-qrcode** — Scan QR
- **qrcode** — Generate QR
- **Leaflet** — Peta GPS
- **Chart.js** — Grafik kehadiran
- **xlsx** + **jsPDF** — Export laporan
- **Zustand** — State management
- **date-fns** — Manipulasi tanggal
- **lucide-react** — Icons

---

© 2026 AbsensiKu Pro — Sistem Absensi Modern
