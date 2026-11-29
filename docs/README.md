# littlerahbit.com

> A soft, hand-illustrated personal gallery site — poems, pets, photos and pieces of Amanda's life. Built with Next.js, shadcn/ui, and a love for lavender.

✨ **Made with love by [RejectModders](https://rejectmodders.dev)** ✨

---

## Features

- 🖼️ **Game photos**: albums, a grid that keeps proportions, captions and descriptions.
- ✍️ **Poems & journal entries** — Markdown-friendly, drag-to-reorder.
- 🐴 **Hand-coded SVG flowers & horses** — recolor via CSS variables, no asset licensing.
- 🌸 **Lavender → baby pink** gradient theme with full light/dark mode.
- 📱 **Mobile-first** — 60fps scroll-reveals, accessible nav, sheet menu.
- 🔐 **Single-admin panel**: phone-first photo and diary forms, content editor.
- 📡 **RSS feed** for poems at `/poems/rss.xml`.
- ♿ **WCAG 2.2 AA** defaults, `prefers-reduced-motion` respected.
- 🚀 **MIT licensed**, self-host anywhere with Node 22+.

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack, Server Actions)
- [TypeScript 5](https://www.typescriptlang.org) (strict)
- [Tailwind CSS 4](https://tailwindcss.com) (CSS-first config)
- [shadcn/ui](https://ui.shadcn.com) (base-nova preset) + [Radix](https://www.radix-ui.com) via [Base UI](https://base-ui.com)
- [Auth.js v5](https://authjs.dev) (Credentials provider, JWT sessions)
- [Drizzle ORM](https://orm.drizzle.team) + [SQLite](https://sqlite.org) via [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- [Framer Motion](https://www.framer.com/motion/) + native CSS `animation-timeline: view()`
- [next-themes](https://github.com/pacocoursey/next-themes), [sonner](https://sonner.emilkowal.ski), [lucide-react](https://lucide.dev)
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
ADMIN_EMAIL="you@example.com"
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

`db:seed` creates the admin user from `ADMIN_EMAIL` / `ADMIN_PASSWORD` and the
six default sections. Change the password from `/admin/settings` after first
login.

### 4. Run

```bash
pnpm dev
```

Visit:

- `http://localhost:3000` — the public site
- `http://localhost:3000/admin/login` — the admin panel

## Deployment

This is a standard Next.js app. It runs anywhere with Node 22+ and a disk that
survives restarts and redeploys.

### Recommended: a VPS or a Pterodactyl panel

1. Set the env vars from `.env.example` in your platform's secret manager
2. Build: `pnpm install && pnpm build`
3. Apply migrations, then start: `pnpm db:migrate && pnpm start` (binds to
   `0.0.0.0:3000` by default; set `PORT=3000` to change). Run the migration
   before every start, so an update never runs against an old schema.
4. On the first deploy, run `pnpm db:seed` once, after the first migration

Run one instance of the app per database file, and keep the file on a local disk,
not a network share.

### Backups

Back up all of these regularly. None of them is in git.

- The database: the `data/` folder (or the file at `DATABASE_PATH`)
- The original pictures: the `originals/` folder next to the database file
  (`data/originals/` by default). If you set `DATABASE_PATH`, back it up too.
- The resized pictures shown on the site: `public/uploads/`

Originals are kept exactly as uploaded, including any location data in them, so
never put that folder under `public/` or share it. Deleting a picture in the
admin area deletes its original and its resized copies. Pictures uploaded before
originals were kept have resized copies only.

Stop the app before copying the database. While it runs, recent writes can still
be in the `-wal` file next to the database, so copying only the `.db` file can
lose them. If a `-wal` file is still there after stopping, copy it too. To
restore, stop the app, replace those folders, remove any leftover `-wal` and
`-shm` files that are not part of the backup, and start again.

Pterodactyl's Backups button copies files while the server runs, so stop the
server before using it.

### Reverse proxy + HTTPS

Put a Caddy / nginx / Traefik in front. The proxy must send `X-Forwarded-Proto`
and `X-Forwarded-For`. Caddy does by default; in nginx set both with
`proxy_set_header`. Without them the sign-in cookie is not marked `Secure` and
every visitor shares one rate limit. Only the proxy should be able to reach the
app's port (bind it to localhost or firewall it), or visitors can fake their
address.

```caddy
littlerahbit.com {
  reverse_proxy localhost:3000
}
```

## Architecture

```
littlerahbit.com/
├── app/
│   ├── (public)/         # visitor pages (Home, About, Poems, …)
│   ├── admin/            # authenticated admin (Start, Photos, Diary, Pages, Settings)
│   ├── api/
│   │   ├── auth/         # Auth.js + password change
│   │   └── upload/       # image upload (magic-byte validated)
│   ├── poems/rss.xml/    # RSS for poems
│   ├── sitemap.ts, robots.ts
│   └── globals.css       # design tokens (light + dark)
├── auth.ts               # Auth.js v5 config
├── components/
│   ├── ui/               # shadcn primitives
│   ├── site/             # header, footer, flowers, horses, lightbox
│   └── admin/            # sidebar, section editor, uploader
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
