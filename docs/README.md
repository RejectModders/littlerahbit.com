# littlerahbit.com

> A soft, hand-illustrated personal gallery site — poems, pets, photos and pieces of Amanda's life. Built with Next.js, shadcn/ui, and a love for lavender.

✨ **Made with love by [RejectModders](https://rejectmodders.dev)** ✨

---

## Features

- 🖼️ **Gallery** — masonry layout, lightbox, captions.
- ✍️ **Poems & journal entries** — Markdown-friendly, drag-to-reorder.
- 🐴 **Hand-coded SVG flowers & horses** — recolor via CSS variables, no asset licensing.
- 🌸 **Lavender → baby pink** gradient theme with full light/dark mode.
- 📱 **Mobile-first** — 60fps scroll-reveals, accessible nav, sheet menu.
- 🔐 **Single-admin panel** — drag-and-drop image uploads, content editor.
- 📡 **RSS feed** for poems at `/poems/rss.xml`.
- ♿ **WCAG 2.2 AA** defaults, `prefers-reduced-motion` respected.
- 🚀 **MIT licensed**, self-host anywhere with Node 20.9+.

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack, Server Actions)
- [TypeScript 5](https://www.typescriptlang.org) (strict)
- [Tailwind CSS 4](https://tailwindcss.com) (CSS-first config)
- [shadcn/ui](https://ui.shadcn.com) (base-nova preset) + [Radix](https://www.radix-ui.com) via [Base UI](https://base-ui.com)
- [Auth.js v5](https://authjs.dev) (Credentials provider, JWT sessions)
- [Drizzle ORM](https://orm.drizzle.team) + [PostgreSQL 16](https://www.postgresql.org)
- [Framer Motion](https://www.framer.com/motion/) + native CSS `animation-timeline: view()`
- [next-themes](https://github.com/pacocoursey/next-themes), [sonner](https://sonner.emilkowal.ski), [lucide-react](https://lucide.dev)
- [sharp](https://sharp.pixelplumbing.com/) for the upload pipeline

## Quick start

### 1. Install

```bash
pnpm install
```

> Requires **Node.js 20.9+** and **pnpm 10+**.

### 2. Configure

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
DATABASE_URL="postgres://amanda:amanda-dev-password@127.0.0.1:5432/littlerahbit?sslmode=disable"
AUTH_SECRET="<run-openssl-rand-base64-32-to-generate>"
ADMIN_EMAIL="you@example.com"
ADMIN_PASSWORD="<a password of 12 characters or more>"
```

> PostgreSQL 16 is required (we use `gen_random_uuid()` via `crypto.randomUUID()` in app code, plus a few Postgres-16 specific types). `sslmode=disable` is only for a database on the same machine. For one reached over a network, use `sslmode=verify-full`, or `require` with a self-signed certificate.

### 3. Start Postgres

Either run a local Postgres 16 server, **or** use the bundled docker-compose:

```bash
docker compose up -d
```

### 4. Migrate and seed

```bash
pnpm db:generate    # only if you changed lib/db/schema.ts
pnpm db:migrate
pnpm db:seed
```

`db:seed` creates the admin user from `ADMIN_EMAIL` / `ADMIN_PASSWORD` and the
six default sections. Change the password from `/admin/settings` after first
login.

### 5. Run

```bash
pnpm dev
```

Visit:

- `http://localhost:3000` — the public site
- `http://localhost:3000/admin/login` — the admin panel

## Deployment

This is a standard Next.js app — it runs anywhere with Node 20.9+ and a
PostgreSQL 16 database.

### Recommended: a VPS with Pterodactyl / Coolify / Render / Railway / fly.io

1. Build the image: `pnpm install && pnpm build`
2. Start the server: `pnpm start` (binds to `0.0.0.0:3000` by default; set
   `PORT=3000` to change)
3. Set the env vars from `.env.example` in your platform's secret manager
4. **Back up `public/uploads/` regularly** — it's outside the database and
   outside git. The admin dashboard has a reminder.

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
│   ├── admin/            # authenticated admin (Dashboard, Sections, Media, Settings)
│   ├── api/
│   │   ├── auth/         # Auth.js + password change
│   │   ├── upload/       # image upload (magic-byte validated)
│   │   └── media/        # media delete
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
│   └── uploads.ts        # sharp pipeline → WebP + 4 sizes
├── drizzle/              # generated SQL migrations
├── public/uploads/       # user-uploaded images (gitignored)
├── docker-compose.yml    # local Postgres for dev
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
