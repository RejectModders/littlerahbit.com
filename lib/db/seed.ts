import "@/lib/env";
import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";

import { db } from "./client";
import { sections, siteConfig, users } from "./schema";
import { ensureDiary } from "../diary";
import { findAdmin } from "../password";
import { ensurePeoplePage } from "../profiles";

async function main() {
  const admin = await findAdmin(db);
  // The panel runs this on every start, so it must leave a live site alone.
  if (process.argv.includes("--first-run") && admin) {
    console.log("Already set up, nothing to seed.");
    process.exit(0);
  }

  console.log("Seeding...");

  // ---- Admin user ----
  const password = process.env.ADMIN_PASSWORD;
  if (!admin && (!password || password.length < 12)) {
    throw new Error("Set ADMIN_PASSWORD (12 characters or more) first.");
  }
  // bcrypt only reads the first 72 bytes of a password.
  if (!admin && Buffer.byteLength(password!) > 72) {
    throw new Error("ADMIN_PASSWORD is too long (72 bytes at most).");
  }

  // ---- Site config ----
  await db
    .insert(siteConfig)
    .values({
      key: "site",
      value: {
        title: "littlerahbit.com",
        tagline: "a small, soft place on the internet.",
        author: "amanda",
      },
    })
    .onConflictDoUpdate({
      target: siteConfig.key,
      set: { value: siteConfig.value, updatedAt: new Date() },
    });

  // ---- Default sections ----
  const defaults: {
    slug: string;
    title: string;
    subtitle: string;
    description: string;
    kind: "about" | "pets" | "gallery" | "custom";
  }[] = [
    {
      slug: "about-me",
      title: "about me",
      subtitle: "a little introduction",
      description: "a little introduction. tell visitors about yourself here.",
      kind: "about",
    },
    {
      slug: "pets",
      title: "pets",
      subtitle: "my furry companions",
      description:
        "the little creatures i share my home with. they are spoiled, they are loved, and they are very much in charge.",
      kind: "pets",
    },
    {
      slug: "gallery",
      title: "photos",
      subtitle: "photos & memories",
      description:
        "snapshots from my camera roll. click any photo to see it bigger.",
      kind: "gallery",
    },
    // Seeded so each of these pages has its own show or hide switch.
    {
      slug: "socials",
      title: "socials",
      subtitle: "where else to find me",
      description: "",
      kind: "custom",
    },
    {
      slug: "wishlist",
      title: "wishlist",
      subtitle: "things i am dreaming about",
      description: "",
      kind: "custom",
    },
  ];

  for (let i = 0; i < defaults.length; i++) {
    const s = defaults[i];
    const found = await db.query.sections.findFirst({
      where: eq(sections.slug, s.slug),
    });
    if (found) {
      console.log(`  • section exists: ${s.slug}`);
      continue;
    }
    await db.insert(sections).values({
      ...s,
      sortOrder: i,
    });
    console.log(`  ✔ section created: ${s.slug}`);
  }

  await ensureDiary(db);
  console.log("  ✔ diary section ready");
  await ensurePeoplePage(db);

  // Last, so a seed that stops halfway runs again with --first-run.
  if (!admin) {
    await db.insert(users).values({
      // Never shown or used: the column only has to be filled.
      email: "admin@localhost",
      name: "amanda",
      passwordHash: await hash(password!, 12),
      role: "admin",
    });
    console.log("  ✔ admin account created");
  } else {
    console.log("  • admin account already exists");
  }

  console.log("Done.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
