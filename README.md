# littlerahbit.com

A soft, lavender personal scrapbook: photos, a diary, friends, pets, a
wishlist and pages of your own, with a password-only admin made for a phone.

[![littlerahbit.com security badge](https://vulnradar.dev/api/badge/ba92895959234088dada033e44d591f8e1f74c47f69f19379a835d19e83f46ca)](https://vulnradar.dev/shared/ba92895959234088dada033e44d591f8e1f74c47f69f19379a835d19e83f46ca)

![The home page, filled with invented sample content](docs/screenshot.png)

## What it does

- **Photos** in albums, shown at their own proportions, with captions.
- **A diary**, profiles for people and pets, an about page, social links and a
  wishlist.
- **Your own pages** with words and pictures, linked at the foot of the site.
- **An admin** where every page can be edited, renamed or hidden.
- **Light and dark colours**, gentle motion that respects reduced motion.
- **Self-hosted**: one Node.js process, one SQLite file and a folder of
  pictures.

Built with Next.js, TypeScript, Tailwind CSS, Base UI, Auth.js, Drizzle, SQLite
and sharp.

## Run it on your computer

You need Node.js 22 or newer and pnpm 10.

```bash
pnpm install
cp .env.example .env.local
```

In `.env.local`, set `AUTH_SECRET` to the output of `openssl rand -base64 32`
and `ADMIN_PASSWORD` to a password of 12 characters or more. Then:

```bash
pnpm db:migrate
pnpm db:seed
pnpm dev
```

The site is at `http://localhost:3000` and the admin at
`http://localhost:3000/admin/login`. There is one account, and signing in asks
only for its password. Change it under Settings after the first sign-in.

The database is `data/littlerahbit.db` unless `DATABASE_PATH` says otherwise.

| Command            | What it does                               |
| ------------------ | ------------------------------------------ |
| `pnpm test`        | Run the tests                              |
| `pnpm lint`        | Run ESLint                                 |
| `pnpm typecheck`   | Check the types                            |
| `pnpm build`       | Production build                           |
| `pnpm start`       | Serve the production build                 |
| `pnpm start:panel` | Server startup: build, migrate and serve   |
| `pnpm format`      | Format with Prettier                       |
| `pnpm db:generate` | Make a migration after changing the schema |

## Put it on a server

[Running the site](docs/README.md) covers deployment, updating, rolling back,
backups and the reverse proxy.

## Security

Please report a security problem privately. [SECURITY.md](SECURITY.md) says how.

## Licence

[MIT](LICENSE)
