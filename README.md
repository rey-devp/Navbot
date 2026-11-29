# Navbot

Navbot adalah library navigasi untuk aplikasi dashboard React. Navbot membantu aplikasi menampilkan halaman, grup navigasi, tautan eksternal, dan command palette dari satu konfigurasi. Data dapat disediakan secara lokal atau dimuat dari endpoint.

## Fitur

- Navigasi bertingkat untuk halaman, grup, dan tautan eksternal.
- Command palette dengan pencarian, shortcut `Ctrl/Cmd + K`, recent pages, dan favorites.
- Custom router adapter serta adapter React Router.
- Filter navigasi berdasarkan permission dan feature flag.
- Remote navigation dengan fallback lokal.
- Tema light dan warm dark yang dapat dikustomisasi melalui CSS variables.

## Instalasi

```bash
npm install navbot
```

Atau langsung dari GitHub:

```bash
npm install github:rey-devp/Navbot
```

Instalasi dari GitHub menjalankan lifecycle `prepare`, yaitu `npm run build`, sehingga `dist/navbot.js` (ESM) dan `dist/navbot.cjs` (CommonJS) dibangun otomatis saat package disiapkan dan tersedia di `node_modules/navbot`.

React 18 atau 19 diperlukan sebagai peer dependency.

## Mulai cepat

```jsx
import { Navbot, NavbotProvider } from "navbot";
import "navbot/styles.css";

const items = [
  { id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" },
  { id: "users", label: "Users", type: "page", path: "/users" },
];

export function AppLayout({ children }) {
  return (
    <NavbotProvider items={items}>
      <Navbot />
      {children}
    </NavbotProvider>
  );
}
```

Untuk menggunakan command palette, aktifkan prop `commandPalette`:

```jsx
<Navbot commandPalette theme="dark" />
```

Shortcut default `Ctrl/Cmd + K` membuka palette. Tema dark memakai palet warm charcoal, olive, sage, lavender, dan terracotta. Token seperti `--navbot-background`, `--navbot-surface`, `--navbot-primary`, dan `--navbot-cta` dapat dioverride pada `.navbot`.

## Keamanan

Permission filtering hanya menyembunyikan item pada UI. Aplikasi tetap wajib memvalidasi authorization pada backend dan route. Navbot tidak menjalankan JavaScript dari konfigurasi remote.

## Pengembangan

```bash
npm install
npm run build
npm test
npm run lint
npm run format:check
```

Contoh aplikasi tersedia di [`examples/basic`](./examples/basic).
