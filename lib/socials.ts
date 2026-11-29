import { z } from "zod";

import type { openDatabase } from "./db/open";
import { webLink, words } from "./fields";
import { readConfig, writeConfig } from "./pages";
import { PLATFORMS, type Platform, type SocialAccount } from "./social-types";

type Db = ReturnType<typeof openDatabase>;

const account = z.object({
  platform: z.enum(Object.keys(PLATFORMS) as [Platform, ...Platform[]]),
  name: words(80, "each name").default(""),
  url: z
    .string()
    .transform((text) => webLink(text) ?? "")
    .pipe(
      z
        .string()
        .min(1, "Every account needs a link starting with https:// or http://.")
        .max(2000, "That link is too long."),
    ),
});

const isUsed = (row: unknown) => {
  const { name, url } = (row ?? {}) as { name?: unknown; url?: unknown };
  return Boolean(String(name ?? "").trim() || String(url ?? "").trim());
};

const socialsInput = z.preprocess(
  // Rows left blank are dropped, so an unused one never blocks saving.
  (rows) => (Array.isArray(rows) ? rows.filter(isUsed) : rows),
  z.array(account).max(30, "Use up to 30 accounts."),
);

/** Stored rows are checked again, so a bad link is never put on a page. */
export async function listSocials(db: Db): Promise<SocialAccount[]> {
  const saved = await readConfig(db, "socials");
  if (!Array.isArray(saved)) return [];
  return saved.flatMap((row) => {
    const parsed = account.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}

/** Replaces the whole list. Returns messages when nothing was saved. */
export async function saveSocials(db: Db, input: unknown): Promise<string[]> {
  const parsed = socialsInput.safeParse(input);
  if (!parsed.success) {
    return [...new Set(parsed.error.issues.map((i) => i.message))];
  }
  await writeConfig(db, "socials", parsed.data);
  return [];
}
