# littlerahbit.com

> A soft, hand-illustrated personal gallery site: a diary, pets, photos and pieces of Amanda's life. Built with Next.js, shadcn/ui, and a love for lavender.

✨ **Made with love by [RejectModders](https://rejectmodders.dev)** ✨

---

## Features

- 🖼️ **Game photos**: albums, a grid that keeps proportions, captions and descriptions.
- ✍️ **Diary and custom pages**: write entries, or make new pages with words and pictures. Their addresses come from the page name.
- 🐴 **Hand-coded SVG flowers & horses** — recolor via CSS variables, no asset licensing.
- 🌸 **Lavender → baby pink** gradient theme with full light/dark mode.
- 📱 **Mobile-first**: gentle motion, accessible nav, thumb-reach admin menu.
- 🔐 **Single-admin panel**: phone-first editing for every page, comfortable on a computer too.
- ♿ **WCAG 2.2 AA** defaults, `prefers-reduced-motion` respected.
- 🚀 **MIT licensed**, self-host anywhere with Node 22+.

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack, Server Actions)
- [TypeScript 5](https://www.typescriptlang.org) (strict)
- [Tailwind CSS 4](https://tailwindcss.com) (CSS-first config)
- [shadcn/ui](https://ui.shadcn.com) (base-nova preset) on [Base UI](https://base-ui.com)
- [Auth.js v5](https://authjs.dev) (Credentials provider, JWT sessions)
- [Drizzle ORM](https://orm.drizzle.team) + [SQLite](https://sqlite.org) via [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- Native CSS animations
- [next-themes](https://github.com/pacocoursey/next-themes), [lucide-react](https://lucide.dev)
- [sharp](https://sharp.pixelplumbing.com/) for the upload pipeline

## Quick start

### 1. Install

```bash
pnpm install
```

> Requires **Node.js 22+** and **pnpm 10+**.

### 2. Configure

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
AUTH_SECRET="<run-openssl-rand-base64-32-to-generate>"
ADMIN_PASSWORD="<a password of 12 characters or more>"
```

> The database is a single SQLite file, `data/littlerahbit.db` by default. No
> database server is needed. Set `DATABASE_PATH` to store it somewhere else.

### 3. Migrate and seed

```bash
pnpm db:generate    # only if you changed lib/db/schema.ts
pnpm db:migrate
pnpm db:seed
```

`db:seed` creates the admin account from `ADMIN_PASSWORD` and the default
sections. There is one account, and signing in asks only for its password.
Change it from `/admin/settings` after first login.

### 4. Run

```bash
pnpm dev
```

Visit:

- `http://localhost:3000` — the public site
- `http://localhost:3000/admin/login` — the admin panel

## Deployment

For a Pterodactyl panel with a generic Node.js egg. It needs Node.js 22 or 24, a
disk that survives restarts, and a reverse proxy with HTTPS in front. Run one
instance of the app per database file, on a local disk, not a network share.

### Startup command

```bash
corepack pnpm start:panel
```

`corepack` ships with Node.js 22 and 24 (it is gone from 25) and runs the pnpm
version named in `package.json`. It downloads pnpm into the home folder, so it
needs no root and no global install. Do not run `corepack enable`, which writes
into the Node.js folder.

The command runs `scripts/start-panel.sh`, which does this in order:

1. Only if the code or a `NEXT_PUBLIC_` value changed since the last good build:
   install all packages from the lockfile, build the site, then remove the dev
   packages.
2. Apply database migrations.
3. Create the admin sign-in and default pages, only while there is no account.
4. Start on `0.0.0.0` and the port in `SERVER_PORT`.

A build takes a few minutes, and the site is offline while it runs. If a step
fails, the later ones do not run: the site stays offline and the error is the
last thing in the console. Fix it and start again. A failed migration leaves the
database unchanged. To force a new install and build, for example if
`node_modules` was removed, delete `.next/source-stamp`.

### Variables

Startup variables are defined by the egg, so ask the panel admin to add these. Do
not put a `.env` file with secrets on the server.

| Variable                          | When        | Value                                                          |
| --------------------------------- | ----------- | -------------------------------------------------------------- |
| `AUTH_SECRET`                     | always      | Secret, 32 characters or more. From `openssl rand -base64 32`. |
| `NEXT_PUBLIC_SITE_URL`            | always      | The public address, such as `https://littlerahbit.com`         |
| `COREPACK_ENABLE_DOWNLOAD_PROMPT` | always      | `0`, so pnpm downloads without asking                          |
| `ADMIN_PASSWORD`                  | first start | Secret. 12 characters or more.                                 |
| `NEXT_PUBLIC_SITE_NAME`           | optional    | Default `littlerahbit.com`                                     |
| `DATABASE_PATH`                   | optional    | Default `data/littlerahbit.db`                                 |
| `MAX_UPLOAD_BYTES`                | optional    | Default `15728640` (15 MB)                                     |

The panel sets `SERVER_PORT`. A changed variable applies at the next start.

The site does not start while `AUTH_SECRET` is missing, shorter than 32
characters or still the example value. Changing it signs everyone out.

### First run

1. Put the code from the `main` branch of
   `https://github.com/RejectModders/littlerahbit.com` in the server's folder.
2. Add the variables and set the startup command.
3. Point the reverse proxy at the server's port and close that port to everyone
   else (see below).
4. Start the server and wait for `Ready in` in the console. The first start
   takes the longest.
5. Sign in at `/admin/login` and change the password under Settings. This signs
   out every device, including the one you are using.
6. Clear the `ADMIN_PASSWORD` value.

Keep the password safe: there is no way to reset a forgotten password today.
Sign-in allows 10 tries per address and 100 in total every 15 minutes. These
counts are kept in memory and reset on restart.

### Updating

1. Stop the server.
2. Make a backup (see below).
3. Get the new code: `git switch main && git pull --ff-only` if you have a shell
   in the server's folder. Otherwise delete `app/`, `components/` and `lib/`,
   then upload the new files. Keep `data/` and `public/uploads/` as they are.
4. Start the server and watch the console until `Ready in`.

### Rolling back

1. Stop the server.
2. Put the earlier version back: `git switch --detach <commit>`, or delete
   `app/`, `components/` and `lib/` and upload its files.
3. If the newer version added files in `drizzle/`, restore the backup made
   before the update. This loses changes made on the site since then.
4. Start the server.

### Backups

None of these is in git.

| Folder            | Holds                                                           |
| ----------------- | --------------------------------------------------------------- |
| `data/`           | The database, and the private original pictures in `originals/` |
| `public/uploads/` | The resized pictures shown on the site                          |

If you set `DATABASE_PATH`, back up the folder that holds that file, including
the `originals/` folder next to it.

1. Stop the server, also before using the panel's backup button. While it runs,
   recent writes can still be in the `-wal` file next to the database.
2. Copy both folders somewhere off the server.
3. Start the server.

To restore, stop the server, replace both folders, delete any `-wal` and `-shm`
files that are not part of the backup, and start again.

Originals are kept exactly as uploaded, including any location data in them, so
never put that folder under `public/` or share it. Deleting a picture in the
admin area deletes its original and its resized copies. Pictures uploaded before
originals were kept have resized copies only.

### Reverse proxy and HTTPS

Only the reverse proxy may reach the app's port. Anyone who reaches it directly
skips HTTPS and can fake their address to get around the sign-in limit. Use a
private address for the allocation or a firewall rule, then check from another
computer that `http://<server address>:<port>` does not answer. Ports published
by Docker can get past `ufw` rules.

Behind Cloudflare, the proxy must set `X-Forwarded-For` to the real visitor
address (`CF-Connecting-IP`), because the sign-in limit reads its last entry.

The proxy must pass `Host`, `X-Forwarded-Proto` and `X-Forwarded-For`. Without
them forms can fail, the sign-in cookie is not marked `Secure` and every visitor
shares one sign-in limit. Caddy passes them by default:

```caddy
littlerahbit.com {
  reverse_proxy <app address>:<port>
}
```

In nginx, set them and allow large uploads:

```nginx
location / {
  proxy_pass http://<app address>:<port>;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-Proto $scheme;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  client_max_body_size 20m;
}
```

### Confirm on your panel

These depend on the panel and have not been checked on a real one.

1. The egg runs the startup command above as written, in the server's folder.
2. Its image has Node.js 22 or 24 with `corepack`, on x64 or arm64 Linux.
3. Who can add startup variables, who can read them, and that their length
   limits fit the secrets.
4. The server has enough memory and disk to build the site.
5. The egg treats `Ready in` as started, and the Stop button stops the server.
6. How new code reaches the folder, and that updating or reinstalling the server
   leaves `data/` and `public/uploads/` alone.
7. The server can reach the npm registry while starting.
8. The port is closed to everything except the reverse proxy.

## Architecture

```
littlerahbit.com/
├── app/
│   ├── (public)/         # visitor pages, including [slug] for custom ones
│   ├── admin/            # authenticated admin (Start, Photos, Diary, Pages, Settings)
│   ├── api/
│   │   ├── auth/         # Auth.js + password change
│   │   └── upload/       # image upload (magic-byte validated)
│   ├── sitemap.ts, robots.ts
│   └── globals.css       # design tokens (light + dark)
├── auth.ts               # Auth.js v5 config
├── components/
│   ├── ui/               # shadcn primitives
│   ├── site/             # header, footer, flowers, horses, lightbox
│   └── admin/            # navigation, forms, picture picker
├── lib/
│   ├── db/               # Drizzle schema, client, migrations, seed
│   ├── photos.ts         # albums, gallery list, editing and deleting
│   └── uploads.ts        # keeps the original, writes WebP in 4 sizes
├── drizzle/              # generated SQL migrations
├── data/                 # SQLite database and original pictures (gitignored)
├── public/uploads/       # user-uploaded images (gitignored)
├── LICENSE (MIT)
└── README.md (you are here)
```

## Scripts

| Command              | What it does                                       |
| -------------------- | -------------------------------------------------- |
| `pnpm dev`           | Start the dev server with Turbopack                |
| `pnpm build`         | Production build                                   |
| `pnpm start`         | Start the production server                        |
| `pnpm start:panel`   | Panel startup: build if changed, migrate, start    |
| `pnpm lint`          | Run ESLint                                         |
| `pnpm typecheck`     | Run `tsc --noEmit`                                 |
| `pnpm test`          | Run the tests                                      |
| `pnpm format`        | Prettier write                                     |
| `pnpm db:generate`   | Generate a Drizzle migration from `schema.ts`      |
| `pnpm db:migrate`    | Apply pending migrations                           |
| `pnpm db:studio`     | Open Drizzle Studio                                |
| `pnpm db:seed`       | Create admin + default sections                    |
| `pnpm hash-password` | Print a bcrypt hash for a password (for env seeds) |

## License

[MIT](./LICENSE) — use, fork, learn, and remix freely.

## Credits

Built by [RejectModders](https://rejectmodders.dev) for Amanda.
