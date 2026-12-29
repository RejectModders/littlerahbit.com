# Running the site

How to put littlerahbit.com on a server, and how the code is laid out. For what
it is and how to run it on your own computer, see the
[main README](../README.md).

## Deployment

For a Pterodactyl panel with a generic Node.js egg. It needs Node.js 22 or 24, a
disk that survives restarts, and a reverse proxy with HTTPS in front. Run one
instance of the app per database file, on a local disk, not a network share.

### Startup command

```bash
node scripts/update.mjs ; node node_modules/next/dist/bin/next start -H 0.0.0.0 -p ${SERVER_PORT}
```

A restart is the whole update. `scripts/update.mjs` installs the latest
release from GitHub when it passes every check below, then the site starts on
`0.0.0.0` and the port in `SERVER_PORT`. As the site starts, before it answers
anything, it applies the database migrations and creates the admin sign-in and
default pages while there is no account (`instrumentation.ts`, which runs
`db:migrate` and `db:seed --first-run`). If either fails, the site does not
start and the error is in the console. A failed migration leaves the database
unchanged.

`scripts/update.mjs` catches its own errors and always ends with exit code 0,
and the `;` rather than `&&` starts the site even if node itself fails on the
script, so a broken updater never keeps the site down. Nothing in the line
fetches a package at start (no `npx`). The updater runs pnpm through
`corepack`, which ships with Node.js 22 and 24 (it is gone from 25) and runs
the pnpm version named in `package.json`. It downloads pnpm into the home
folder, so it needs no root and no global install. Do not run
`corepack enable`, which writes into the Node.js folder.

#### What it does at each start

1. Takes `.update/lock`, so two starts never work on the folder at once. A
   lock from a process that is gone, or older than half an hour, is taken
   over, and on Linux also one whose pid now belongs to a process that started
   later than the one that wrote it.
2. Asks GitHub's public API for the latest release of
   `RejectModders/littlerahbit.com`. `GITHUB_TOKEN`, when set, goes to
   api.github.com only. Any error, an answer over 1 MB (20 MB for a file list),
   or no answer within two minutes means no update this time.
3. Checks it (see below), downloads the tarball of that exact commit into
   `.update/incoming/`, unpacks it itself, works out the git tree id of what it
   unpacked and requires the tree id the signed tag names.
4. Runs `pnpm audit --audit-level high` on the release's own lockfile, and
   checks there is room on the disk: twice the release, twice `node_modules`
   and once `.next`.
5. With the site stopped, copies every file about to change or go to
   `.update/previous/`, writes the new files (its own `scripts/update` files
   last) and removes the ones the new release no longer has.
6. Moves `node_modules` and `.next` to `.update/previous-node_modules` and
   `.update/previous-.next`, then does what `start:panel` does: installs every
   package from the lockfile, builds, and removes the dev packages.

Each step writes one line starting with `[update]` to the console. When a step
fails, pnpm's output follows on indented lines, without control characters and
without the values of settings whose names hold TOKEN, SECRET, HASH, PASSWORD
or KEY (values under 8 characters are not hidden, so make every secret longer).
The state (installed tag and commit, the last check, failed and held tags, and
anything that needs your attention) is in `.update/state.json`.

The first start under the updater has no state yet. It installs the packages
and builds before the site starts, so the folder ends up as an update leaves
it. The same happens when the version in `package.json` is not the one the
state records (a release put in by hand), and when `node_modules` or
`.next/BUILD_ID` is missing. If that build fails, the old `node_modules` and
`.next` come back and the site starts as before. After three failed tries in a
row for one version it stops trying; remove `"build"` from `.update/state.json`
once the cause is fixed.

#### What it refuses

A release is installed only when all of these hold. Anything else leaves the
site as it is and is logged.

- The tag is `vX.Y.Z`, newer than the version in `package.json`, not in the
  failed list and not held (see Rolling back).
- `refs/tags/<tag>` is an annotated tag whose OpenPGP signature checks out on
  the server against the key in `scripts/update/release-key.pem` (fingerprint
  `883D 6089 3387 592C 5B8E CAA2 424A BC15 ACED EAE0`). The signed text names
  this tag, the commit, and exactly one line `tree <id>` with the commit's
  tree. The signature must carry the time it was made, not more than five
  minutes ahead of the server's clock, must not have expired, and must have no
  critical part the check does not understand. GitHub must call it verified as
  well, but its word alone is not enough: a stolen account could add a key.
- The commit is on `main` (main's head or behind it). A tag named `main`
  refuses every release.
- The tarball holds only plain files and folders inside the release (no links,
  devices, absolute paths or `..`, no `~` followed by a digit, no name ending
  in a dot or space), stays under 30 MB packed, 150 MB unpacked and 3,000
  entries, and its git tree id is the one in the signed tag. So the files that
  are installed are the ones you signed.
- `package.json` in it carries the tag's version.
- `pnpm audit` finds no high or critical advisory. A registry that does not
  answer refuses the release too; it is tried again at the next start.
- The disk has room for it; otherwise it is tried again at the next start.

The updater never touches `.env` or any other `.env*` file, `data/`,
`public/uploads/`, any `originals/` folder, files ending in `.db` or `.db-`
something, the file at `DATABASE_PATH` and its `-wal` and `-shm` files when it
is inside the site folder, `.update/` itself, or any file that neither the old
nor the new release lists. Names are compared without regard to case.

#### Once, by the owner

1. Make a backup (see below).
2. Install the first release that has the updater by hand, as in Updating
   below. Its own tag must carry the tree line, because the first update reads
   the list of files to replace from it, so `v1.0.4` and older cannot be that
   release.
3. Change the startup command in the panel to the line above.
4. Turn on crash detection for the server, so the panel restarts the site after
   a crash; going back after a crash loop depends on it.
5. Allow the hidden `.update/` folder in the server's folder. It holds the old
   files and the download, and for 15 minutes after an install the old
   `node_modules` and `.next`. Leave disk room for about three copies of the
   site with `node_modules`.
6. On GitHub, add a ruleset for `v*` tags (only you may create, move or delete
   them), turn on immutable releases, and protect `main` against force pushes
   and deletion: the on-main check trusts main's history.

#### Making a release

The version pull request first, then on an up to date `main`, with the notes
in `notes.md` and the tree line as its last line:

```bash
git switch main && git pull --ff-only
echo "tree $(git rev-parse 'HEAD^{tree}')" >> notes.md
git tag -s v1.1.0 -F notes.md
git cat-file -p v1.1.0        # the notes, then "tree <40 hex>", then the signature
git push origin v1.1.0
```

Run the `echo` on the commit being tagged. The release workflow publishes the
notes without the tree line and the signature, and only when the audit passes.

- Sign with the key above (`git config user.signingkey`). A tag signed with any
  other key never installs. The key can only change in a release signed by
  the old one, which brings the new `release-key.pem`. A revoked key is only
  noticed through GitHub's verified flag, so after a key leaks, ship a release
  signed by a new key as soon as you can.
- Never delete or move a signed tag. Withdraw a release by publishing a higher
  version: a signed tag that comes back installs if it is the newest.
- Keep `export-ignore`, `export-subst` and filters out of `.gitattributes`:
  they change GitHub's tarball, and a tarball that is not the signed tree
  never installs.
- File names with `: ? * " < > |` or a backslash, a `~` followed by a digit,
  or a dot or space at the end never install. A release that turns a file into
  a folder of the same name, or the other way round, never installs either.
  Rename instead.
- A build that fails for a reason that is not the release's own and names no
  network error (a full disk, for example) marks a good release failed. Fix
  the cause, remove the tag from `"failed"` in `.update/state.json` and
  restart.

#### Manual alternative

```bash
corepack pnpm start:panel
```

This runs `scripts/start-panel.sh`, which never updates anything:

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
| `GITHUB_TOKEN`                    | optional    | Read-only token, for a higher GitHub rate limit when updating  |
| `NEXT_PUBLIC_SITE_NAME`           | optional    | Default `littlerahbit.com`                                     |
| `DATABASE_PATH`                   | optional    | Default `data/littlerahbit.db`                                 |
| `MAX_UPLOAD_BYTES`                | optional    | Default `15728640` (15 MB)                                     |

The panel sets `SERVER_PORT`. A changed variable applies at the next start.
Startup variables also reach the scripts pnpm runs while installing: the
site's own `prepare` and the install scripts of `esbuild` and `sharp`, the only
packages allowed to run one.

The site does not start while `AUTH_SECRET` is missing, shorter than 32
characters or still the example value. Changing it signs everyone out.

### First run

1. Put the code of the latest release of
   `https://github.com/RejectModders/littlerahbit.com` in the server's folder.
2. Add the variables and set the startup command. Do the steps in "Once, by
   the owner" above.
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

With the startup command above, restart the server and watch the console until
`Ready in`. The `[update]` lines say what was installed or why nothing was.
The site is offline while a new release installs and builds, a few minutes.

The updater does not back up the database. A release with new files in
`drizzle/` changes the database at its first start, and going back to the old
version does not undo that, so keep regular backups (see below).

To put a release in by hand, which the first release with the updater needs:

1. Stop the server.
2. Make a backup (see below).
3. Get the new code: `git switch --detach v<version>` if you have a shell in the
   server's folder. Otherwise delete `app/`, `components/`, `lib/` and
   `scripts/`, then upload the new files. Keep `data/`, `public/uploads/` and
   `.update/` as they are.
4. Start the server and watch the console until `Ready in`.

### Rolling back

The updater goes back by itself, by copying and renaming only, with no network
and no build: the old files come back from `.update/previous/`, and
`node_modules` and `.next` from `.update/previous-node_modules` and
`.update/previous-.next`. The database is not put back.

- **A build that ran and failed:** the tag is marked failed and skipped from
  then on. To try it again, remove it from `"failed"` in `.update/state.json`
  and restart.
- **The install failing, a build killed (memory, the time limit), a network
  error during the build, a kill halfway (a restart, a crash, the server
  stopping):** the tag is held for six hours, then tried again. The third time
  it goes back it is marked failed.
- **A crash loop within 15 minutes of an install:** counting the install's own
  start and every later start within three minutes of the one before, the
  third puts the old version back, held the same way. A migration that fails
  stops the site at each start, so it counts as a crash. The panel may not
  restart a server that crashes twice within a minute; press Start yourself
  within 15 minutes of the install.

If going back itself fails (a full disk, a file that cannot be replaced),
every start tries again first and installs nothing until it works. The old
`node_modules` and `.next` come back first, so the old build serves meanwhile.

To go back to an older release yourself:

1. Stop the server.
2. Add the newer tag to `"failed"` in `.update/state.json`, or the next start
   installs it again.
3. Put the earlier version in by hand, as in Updating above.
4. If the newer version added files in `drizzle/`, restore the backup made
   before it. This loses changes made on the site since then.
5. Start the server.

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

Behind Cloudflare the two examples above would record Cloudflare's address, so
every visitor on the same edge would share one sign-in limit. There the proxy
must replace `X-Forwarded-For` with the real visitor address, because the
sign-in limit reads its last entry. In Caddy:

```caddy
reverse_proxy <app address>:<port> {
  header_up X-Forwarded-For {header.CF-Connecting-IP}
}
```

In nginx, replace the `X-Forwarded-For` line in the example above with
`proxy_set_header X-Forwarded-For $http_cf_connecting_ip;`. Two lines would send
two headers. Only do this when the proxy accepts connections from Cloudflare
and nothing else (its address ranges, or a Cloudflare Tunnel), or anyone could
set that header themselves.

### Confirm on your panel

These depend on the panel and have not been checked on a real one.

1. The egg runs the startup command above as written, in the server's folder.
2. Its image has Node.js 22 or 24 with `corepack`, on x64 or arm64 Linux.
3. Who can add startup variables, who can read them, and that their length
   limits fit the secrets.
4. The server has enough memory and disk to build the site.
5. The egg treats `Ready in` as started, and the Stop button stops the server.
6. That updating or reinstalling the server leaves `data/`,
   `public/uploads/` and `.update/` alone.
7. The server can reach the npm registry and api.github.com while starting.
8. The port is closed to everything except the reverse proxy.

## Architecture

```
littlerahbit.com/
├── app/
│   ├── (public)/         # visitor pages, including [slug] for custom ones
│   ├── admin/            # the signed-in screens
│   ├── api/
│   │   ├── auth/         # Auth.js + password change
│   │   └── upload/       # image upload (magic-byte validated)
│   ├── sitemap.ts, robots.ts
│   ├── llms.txt/         # a short page list for AI apps
│   └── globals.css       # design tokens (light + dark)
├── components/
│   ├── ui/               # shadcn primitives
│   ├── site/             # header, footer, flowers, picture viewer
│   └── admin/            # navigation, forms, picture picker
├── lib/
│   ├── db/               # Drizzle schema, client, migrations, seed
│   ├── auth.ts           # Auth.js v5 settings
│   ├── photos.ts         # albums, gallery list, editing and deleting
│   └── uploads.ts        # keeps the original, writes WebP in 4 sizes
├── drizzle/              # generated SQL migrations
├── data/                 # SQLite database and original pictures (gitignored)
├── public/uploads/       # user-uploaded images (gitignored)
├── scripts/update/       # the self-updater that scripts/update.mjs runs
├── instrumentation.ts    # weak AUTH_SECRET check, migrations, first seed
└── proxy.ts              # sends signed-out visitors to the sign-in page
```

## Scripts

| Command              | What it does                                       |
| -------------------- | -------------------------------------------------- |
| `pnpm dev`           | Start the dev server with Turbopack                |
| `pnpm build`         | Production build                                   |
| `pnpm start`         | Migrate, then start the production server          |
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
