<div align="center">
  <img src="public/logo.png" alt="Logo My Wallet" width="120" />
  <h1>My Wallet</h1>
  <p>Aplikasi web manajemen uang saku dan pencatatan keuangan pribadi harian, mingguan, serta bulanan.</p>
  <p>
    <a href="https://mywallet.shukohdev.web.id/"><strong>Website Resmi: mywallet.shukohdev.web.id</strong></a>
  </p>
</div>

Aplikasi manajemen keuangan pribadi yang dirancang cepat, simpel, dan bekerja secara offline (PWA). Membantu membagi anggaran uang saku, memantau pengeluaran, mencatat tagihan rutin, serta memonitor target tabungan.

- **Link Website**: [https://mywallet.shukohdev.web.id/](https://mywallet.shukohdev.web.id/)

## Fitur Utama

- **Alokasi Uang Saku**: Pembagian anggaran per kategori sesuai profil (Tinggal di Rumah / Kos) dengan persentase fleksibel.
- **Pencatatan Cepat**: Catat pemasukan dan pengeluaran harian dengan dukungan lampiran bukti foto.
- **Kewajiban & Tagihan**: Pengingat tagihan rutin dan cicilan utang bulanan lengkap dengan kalender mini.
- **Target Tabungan**: Kelola target simpanan berbunga majemuk, wishlist impian, dana musiman, serta riwayat tabungan akhir periode.
- **Analisis & Laporan**: Grafik arus kas visual, evaluasi kesehatan keuangan, dan ekspor laporan ke format PDF atau Excel (.xlsx).
- **Multi-Akun & Sinkronisasi**: Mendukung penyimpanan lokal offline, sinkronisasi ke backend **Rust (Axum + SQLite + Argon2id + JWT)**, dan fallback Supabase opsional.
- **Mesin Hitung Rust WASM**: Rumus inti (`round_to_500`, konversi periode, bunga majemuk, perhitungan `sweep`) dijalankan melalui WebAssembly (`crates/finance-core`) dengan fallback TypeScript otomatis.
- **PWA & Akses Offline**: Dapat diinstal di Android, iOS, maupun desktop dan tetap berfungsi tanpa koneksi internet.

## Teknologi

- **Frontend**: React 19, TypeScript, Vite 8, Chart.js, CSS3
- **Shared Core / WASM**: Rust (`crates/finance-core` + `wasm-bindgen`)
- **Backend API**: Rust (`crates/backend-api` — Axum 0.8, Tokio, SQLx SQLite, Argon2id, JWT)
- **Penyimpanan Klien**: LocalStorage, IndexedDB, & PWA Cache API

## Privasi Data

Data transaksi dan anggaran tersimpan di browser Anda melalui `localStorage` dan `IndexedDB`. Saat backend Rust Axum aktif, seluruh endpoint sinkronisasi dan laporan dilindungi autentikasi `Bearer <JWT>` dengan hash password Argon2id.
