# FamilyHub

A household app that runs on your own server: tasks, routines, shopping, finances, calendar, pets, goals, home improvements and documents. It opens on the phone and the computer, only inside your private [Tailscale](https://tailscale.com) network.

**[See the page and try it in the browser](https://isisalencastro.github.io/FamilyHub/)** (invented family, nothing to install)

![Two screens of the app: the day of the house, and the bills of the month](docs/img/cover-en.png)

The interface is in Portuguese.

## How it works

```
React PWA (phone, computer)
      │  HTTPS inside the tailnet
      ▼
tailscale serve ──▶ Node server on 127.0.0.1 ──▶ SQLite + files on disk
      ▲                     │
      └── live updates ─────┘  (Server-Sent Events)
```

- **Server** (`servidor/`): Node.js with no npm dependencies. `esquema.mjs` defines the tables, and `servidor.mjs` has the API, files and live updates.
- **App** (`src/`): React, TypeScript, Vite and Zustand. `stores/` holds each area, `pages/` the screens, and `lib/` the date and finance rules.
- **Data** in `~/.local/share/familyhub`: the database, the documents and one database copy per day (the last 14).

## Decisions

- **Data stays at home.** The server only listens on `127.0.0.1`, and Tailscale is what publishes it.
- **There is no password.** Anyone in your tailnet can use the app, so keep the tailnet to people you trust.
- **The API is strict.** It only accepts known tables and columns, refuses edits without a filter and writes from other origins, and saves a list completely or not at all.
- **Tests run against a real database**, covering permissions, month rollover, backups and live updates.

## Install

You need Node.js 22.13 or newer, and Tailscale signed in, on a Linux machine with systemd.

```bash
cp casa.exemplo.json casa.json   # the names of the two people in the house
./instalar.sh                    # builds, creates the service, publishes at https://<server>:7480
./instalar.sh --remover          # turns it off; the data stays
```

On an iPhone, open the address in Safari and choose Share → Add to Home Screen.

Optional off-site backup to Google Drive through rclone, every day at 3:30:

```bash
servidor/drive.sh --ligar REMOTE:folder
```

To restore, stop the service, put the chosen copy in place of `casa.db` and the documents in `arquivos/`, delete `casa.db-wal` and `casa.db-shm` if they exist, and start it again.

## Development

```bash
npm install
npm run servidor   # API on port 7480 (FH_PORTA and FH_DADOS change the port and the folder)
npm run dev        # app at http://localhost:1420
npm test
npm run demo       # rebuilds the browser demo in docs/demo
```
