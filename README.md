# Family Hub

🇺🇸 English · 🇧🇷 [Leia em português](README.pt-BR.md)

**A central hub for family management**: a desktop app that brings together finance, tasks, documents, calendar,
weekly meals, pets and more, all synced in real time across multiple computers.

<div align="center">
  <img src="public/favicon.svg" alt="Family Hub logo" width="96"/>
  <br/><br/>
  <strong>v0.4.0</strong> &nbsp;|&nbsp; Windows desktop &nbsp;|&nbsp; Tauri v2 + React 19 + Supabase
</div>

> The app interface is in Brazilian Portuguese.

## Highlights

- **Real-time sync** between computers through Supabase Realtime: every Zustand store loads, subscribes and updates
  itself on INSERT/UPDATE/DELETE.
- **Native auto-update** with the Tauri Updater: signed installers, a progress toast and silent install.
- **Release pipeline on GitHub Actions**: build, sign, upload to Supabase Storage, publish `latest.json` and create a
  GitHub Release from a single tag.
- **Offline-friendly documents**: uploads to Supabase Storage with a local IndexedDB cache.
- **Tested** with Vitest and Testing Library.

---

## Features

### Dashboard
Central panel with widgets for weather, calendar, news (RSS), pending tasks, finance and shortcuts. Adapts to the
active workspace (per family member or an overview).

### Tasks & Shopping
Kanban board with drag and drop, a shopping list with categories and priorities, and goals with milestones.

### Family finance
Full money management with **Plan** and **Credit** tabs: monthly income, fixed expenses, credit and installments,
individual debts and a monthly financial thermometer.

### Documents
Secure document storage organized by category (IDs, receipts, contracts, etc.) with upload to Supabase Storage and a
local IndexedDB cache.

### Calendar
Calendar with events and per-day comments, supporting multiple authors.

### Weekly meal plan
Weekly meal planning by type (lunch/dinner), with costs and day-by-day organization.

### Pets
Pet records with vaccination tracking and full medical history.

### Settings
Supabase connection, active workspace and system preferences.

### Auto-update
Native auto-update through the Tauri Updater: when a new version is published, the app shows a toast with a progress
bar to download and install it automatically.

---

## Tech stack

| Layer | Technology |
|--------|-----------|
| **Desktop runtime** | [Tauri v2](https://v2.tauri.app/) (Rust) |
| **Front-end** | [React 19](https://react.dev/) + TypeScript |
| **Build tool** | [Vite 7](https://vitejs.dev/) |
| **Styling** | [Tailwind CSS 4](https://tailwindcss.com/) + CSS variables |
| **Global state** | [Zustand 5](https://github.com/pmndrs/zustand) |
| **Routing** | [React Router DOM 7](https://reactrouter.com/) |
| **Back-end** | [Supabase](https://supabase.com/) (PostgreSQL + Realtime + Storage) |
| **Drag & drop** | [@dnd-kit](https://dndkit.com/) |
| **Icons** | [Lucide React](https://lucide.dev/) |
| **Tests** | [Vitest](https://vitest.dev/) + Testing Library |
| **CI/CD** | GitHub Actions |
| **Auto-update** | Tauri Updater plugin + Supabase Storage |

---

## Prerequisites

- [Node.js 20+](https://nodejs.org/)
- [Rust](https://www.rust-lang.org/tools/install) (stable toolchain)
- Visual Studio C++ Build Tools (Windows)
- A configured [Supabase](https://supabase.com/) project

---

## Installation and setup

### 1. Clone the repository

```bash
git clone https://github.com/isisalencastro/FamilyHub.git
cd FamilyHub
npm install
```

### 2. Environment variables

Create a `.env` file at the project root (see `.env.example`):

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Find these keys in **Supabase Dashboard > Settings > API**.

### 3. Database

Run the SQL migrations in the Supabase SQL editor, in this order:

1. `supabase/migration.sql`: base tables (tasks, transactions, documents, etc.)
2. `supabase/migration_v2_sync.sql`: sync tables (shopping, calendar, goals, pets, meals, family finance)

### 4. Run in development

```bash
# Front-end in the browser (port 1420)
npm run dev

# Desktop app with hot reload
npm run tauri dev
```

### 5. Production build

```bash
npm run tauri build
```

The `.exe` installer is generated in `src-tauri/target/release/bundle/nsis/`.

---

## Project structure

```
FamilyHub/
├── .github/workflows/release.yml   # CI/CD: automatic build and release
├── public/                         # Static assets
├── src/
│   ├── components/                 # Reusable components (widgets, sidebar, update toast...)
│   ├── hooks/useFileUpload.ts
│   ├── lib/                        # Services: Supabase client, IndexedDB cache, notifications, RSS
│   ├── pages/                      # Routes: Dashboard, Tasks, Finance, Docs, Calendar, Menus, Pets, Settings
│   ├── stores/                     # Global state (Zustand), one store per domain
│   ├── types/index.ts
│   ├── App.tsx                     # Routing and bootstrap
│   ├── main.tsx
│   └── index.css                   # Design system (CSS variables)
├── src-tauri/
│   ├── src/lib.rs                  # Rust commands (Ollama integration)
│   ├── capabilities/default.json   # Tauri permissions
│   └── tauri.conf.json             # Tauri + Updater configuration
├── supabase/
│   ├── migration.sql               # Base migration
│   └── migration_v2_sync.sql       # Sync migration
├── package.json
├── vite.config.ts
└── tsconfig.json
```

---

## Real-time sync

All data is synced through **Supabase Realtime**. Each Zustand store:

1. **Loads** data from Supabase on startup
2. **Subscribes** to a Realtime channel to receive INSERT/UPDATE/DELETE instantly
3. **Updates** local state automatically

Changes made on one computer show up immediately on every other computer with the app open.

---

## Auto-update system

### How it works

1. On startup, the app checks `latest.json` in Supabase Storage
2. If a newer version exists, a **toast** appears in the bottom corner
3. The user clicks **"Update now"** and the download runs with a progress bar
4. After the download, the installer runs automatically (passive mode)

### Publishing a new version

```bash
# 1. Bump the version in package.json, tauri.conf.json and updateStore.ts
# 2. Commit and push
git commit -am "release: v0.5.0" && git push

# 3. Create and push the tag
git tag v0.5.0
git push origin v0.5.0
```

**GitHub Actions** handles the rest:
- Builds the app for Windows
- Signs the installer with the Tauri Updater key
- Uploads the `.exe` and signature to Supabase Storage
- Generates `latest.json` with the version metadata
- Updates the `app_version` table in Supabase (Realtime trigger)
- Creates a GitHub Release with the assets

### Required GitHub secrets

Configure them in **Settings > Secrets and variables > Actions**:

| Secret | Description |
|--------|-----------|
| `TAURI_SIGNING_PRIVATE_KEY` | Contents of the private key (`~/.tauri/family-hub.key`) |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (Dashboard > Settings > API) |

---

## Routes

| Route | Page | Description |
|------|--------|-----------|
| `/` | Dashboard | Widgets and summaries |
| `/tasks` | Tasks | Kanban tasks + shopping + goals |
| `/finance` | Finance | Family finance (Plan/Credit) |
| `/docs` | Docs | Documents by category |
| `/calendar` | CalendarView | Calendar with events and comments |
| `/menus` | MenusView | Weekly meal plan |
| `/pets` | Pets | Pets, vaccinations, medical history |
| `/settings` | Settings | System settings |

---

## Supabase tables

### Base (`migration.sql`)
`tasks`, `projects`, `board_columns`, `board_cards`, `transactions`, `conversations`, `chat_messages`, `memories`, `documents`

### Sync (`migration_v2_sync.sql`)
`shopping_categories`, `shopping_items`, `calendar_events`, `calendar_comments`, `goals`, `goal_milestones`, `pets`, `pet_vaccinations`, `pet_medical_records`, `meals`, `family_finance_entradas`, `family_finance_fixos`, `family_finance_creditos`, `family_finance_dividas`, `family_finance_problemas`, `family_finance_termometro`

### Storage buckets
- `documents`: user document files
- `app-updates`: installers and update metadata (public)

### Auto-update
`app_version`: a single row with the current version, changelog and download URL

---

## Scripts

```bash
npm run dev          # Development server (Vite, port 1420)
npm run build        # Front-end build (TypeScript + Vite)
npm run tauri dev    # Desktop app with hot reload
npm run tauri build  # Production build (generates the .exe installer)
npm run build:app    # Build and copy the installer to the project root
npm run test         # Run tests (Vitest)
```

---

## License

All rights reserved. The source is public for portfolio purposes.
