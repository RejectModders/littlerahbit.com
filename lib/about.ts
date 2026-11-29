import { z } from "zod";

import { ABOUT_LISTS, type About } from "./about-types";
import type { openDatabase } from "./db/open";
import { list, words } from "./fields";
import { findPage, readConfig, writeConfig } from "./pages";

type Db = ReturnType<typeof openDatabase>;

const aboutList = (key: (typeof ABOUT_LISTS)[number]["key"]) => {
  const { max, noun } = ABOUT_LISTS.find((entry) => entry.key === key)!;
  return list(max, noun);
};

const aboutInput = z.object({
  intro: words(5000, "the introduction").default(""),
  hobbies: aboutList("hobbies"),
  games: aboutList("games"),
  music: aboutList("music"),
  activities: aboutList("activities"),
  facts: aboutList("facts"),
});

export async function getAbout(db: Db): Promise<About> {
  const saved = aboutInput.safeParse(await readConfig(db, "about"));
  if (saved.success) return saved.data;
  // Until the first save, the introduction is the one on the page record.
  const section = await findPage(db, "about-me");
  return { ...aboutInput.parse({}), intro: section?.description ?? "" };
}

/** Returns messages when nothing was saved. */
export async function saveAbout(db: Db, input: unknown): Promise<string[]> {
  const parsed = aboutInput.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map((i) => i.message);
  await writeConfig(db, "about", parsed.data);
  return [];
}
