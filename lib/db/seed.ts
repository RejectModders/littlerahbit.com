import "@/lib/env";
import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";

import { db } from "./client";
import { sections, siteConfig, users } from "./schema";
import { ensureDiary } from "../diary";

async function main() {
  // The panel runs this on every start, so it must leave a live site alone.
  if (process.argv.includes("--first-run") && (await db.$count(users)) > 0) {
    console.log("Already set up, nothing to seed.");
    process.exit(0);
  }

  console.log("Seeding…");

  // ---- Admin user ----
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) {
    throw new Error(
      "Set ADMIN_EMAIL and ADMIN_PASSWORD (12 characters or more) first.",
    );
  }

  // ---- Site config ----
  await db
    .insert(siteConfig)
    .values({
      key: "site",
      value: {
        title: "littlerahbit.com",
        tagline: "A small, soft place on the internet.",
        author: "Amanda",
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
    kind:
      | "about"
      | "relationship"
      | "poems"
      | "interests"
      | "pets"
      | "gallery"
      | "custom";
  }[] = [
    {
      slug: "about-me",
      title: "About me",
      subtitle: "a little introduction",
      description: "A little introduction. Tell visitors about yourself here.",
      kind: "about",
    },
    {
      slug: "us",
      title: "Us",
      subtitle: "my favorite story so far",
      description:
        "The story of us, told in little pieces. The laughs, the late nights, the little things in between.",
      kind: "relationship",
    },
    {
      slug: "poems",
      title: "Poems",
      subtitle: "little pieces of my heart",
      description:
        "Short, sometimes silly, sometimes soft. Things I wrote down because I didn't want to forget the feeling.",
      kind: "poems",
    },
    {
      slug: "interests",
      title: "Interests",
      subtitle: "things I love to do",
      description:
        "The hobbies and obsessions that fill my days, from drawing to collecting to whatever rabbit hole I fell down this week.",
      kind: "interests",
    },
    {
      slug: "pets",
      title: "Pets",
      subtitle: "my furry companions",
      description:
        "The little creatures I share my home with. They are spoiled, they are loved, and they are very much in charge.",
      kind: "pets",
    },
    {
      slug: "gallery",
      title: "game photos",
      subtitle: "photos & memories",
      description:
        "Snapshots from my camera roll. Click any photo to see it bigger.",
      kind: "gallery",
    },
    // Seeded so each of these pages has its own show or hide switch.
    {
      slug: "socials",
      title: "Socials",
      subtitle: "where else to find me",
      description: "",
      kind: "custom",
    },
    {
      slug: "wishlist",
      title: "Wishlist",
      subtitle: "things I am dreaming about",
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

  // Last, so a seed that stops halfway runs again with --first-run.
  const existing = await db.query.users.findFirst({
    where: eq(users.email, email),
  });
  if (!existing) {
    const passwordHash = await hash(password, 12);
    await db.insert(users).values({
      email,
      name: "Amanda",
      passwordHash,
      role: "admin",
    });
    console.log(`  ✔ admin user created: ${email}`);
  } else {
    console.log(`  • admin user already exists: ${email}`);
  }

  console.log("Done.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
