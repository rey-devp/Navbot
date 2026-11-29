# Planning Perbaikan Instalasi Navbot dari GitHub

## Tujuan

Memastikan Navbot dapat diinstal langsung dari GitHub:

```bash
npm install github:rey-devp/Navbot
```

Setelah instalasi, file build yang dirujuk oleh `package.json` harus tersedia:

- `dist/navbot.js` untuk ESM.
- `dist/navbot.cjs` untuk CommonJS.

## Masalah Saat Ini

- `package.json` menunjuk entry point ke folder `dist/`.
- Folder `dist/` diabaikan oleh Git melalui `.gitignore`.
- Belum ada lifecycle script untuk membangun package saat dipasang dari GitHub.

Akibatnya, folder `node_modules/navbot` tidak berisi file entry point yang dibutuhkan.

## Rencana Perbaikan

### 1. Tambahkan lifecycle `prepare`

Tambahkan script berikut pada `scripts` di `package.json`:

```json
"prepare": "npm run build"
```

Script tersebut menjalankan Vite build saat npm menyiapkan dependency Git dan menghasilkan file di `dist/`.

Pertahankan konfigurasi berikut:

- Script `build` yang sudah ada.
- `vite` di `devDependencies`.
- Entry point ESM dan CommonJS.
- `"files": ["dist", "styles.css", "README.md"]`.

Folder `dist/` tetap boleh diabaikan oleh Git karena akan dibuat saat proses instalasi atau packing.

### 2. Perbarui petunjuk instalasi README

Tambahkan cara instalasi dari GitHub:

```bash
npm install github:rey-devp/Navbot
```

Jelaskan bahwa lifecycle `prepare` membangun output package saat instalasi dari Git.

### 3. Verifikasi build lokal

Jalankan:

```bash
npm install
npm run build
```

Pastikan file berikut terbentuk:

```text
dist/navbot.js
dist/navbot.cjs
```

### 4. Verifikasi isi package

Jalankan:

```bash
npm pack --dry-run
```

Pastikan daftar file package mencakup:

```text
dist/navbot.js
dist/navbot.cjs
styles.css
README.md
```

### 5. Verifikasi instalasi dari GitHub

Setelah perubahan didorong ke GitHub:

1. Buat proyek uji dengan React 18 atau 19.
2. Instal Navbot dari commit perbaikan:

   ```bash
   npm install github:rey-devp/Navbot#<commit-hash>
   ```

3. Pastikan `node_modules/navbot/dist/` berisi file build.
4. Uji import package dan stylesheet:

   ```js
   import { Navbot, NavbotProvider } from "navbot";
   import "navbot/styles.css";
   ```

5. Jalankan build proyek uji dan pastikan error `Module not found: Can't resolve 'navbot'` tidak muncul.

### 6. Jalankan quality gate

```bash
npm run build
npm test
npm run lint
npm run format:check
```

## Kriteria Penerimaan

- Instalasi dari GitHub menjalankan `prepare` dan membangun `dist/`.
- Entry point ESM dan CommonJS tersedia setelah instalasi.
- `npm pack --dry-run` menunjukkan file build dalam package.
- Import `navbot` dan `navbot/styles.css` dapat dikompilasi di proyek React.
- Folder `dist/` tidak perlu disimpan di Git.
- Build, tes, lint, dan pemeriksaan format lulus.

## Catatan

- Pengguna yang sudah memasang commit lama perlu memperbarui dependency ke commit terbaru. Jika lockfile masih menunjuk ke commit lama, gunakan commit hash baru atau perbarui referensi package pada lockfile.
- Package untuk registry npm juga harus menyertakan `dist/`; jalankan build sebelum packing atau publishing.
- Instalasi dari GitHub menjalankan script `prepare` di repository Navbot. Instal dari repository dan commit yang dipercaya.
