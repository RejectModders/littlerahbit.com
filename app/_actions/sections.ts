"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { entries, sections } from "@/lib/db/schema";

const sectionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1, "Title is required"),
  subtitle: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  kind: z.enum([
    "about",
    "relationship",
    "poems",
    "interests",
    "pets",
    "gallery",
    "custom",
  ]),
  sortOrder: z.coerce.number().int().default(0),
  published: z
    .union([
      z.literal("on"),
      z.literal("true"),
      z.literal("false"),
      z.literal(""),
      z.null(),
      z.undefined(),
    ])
    .transform((v) => v === "on" || v === "true")
    .default(false),
});

export async function saveSection(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Not authenticated");

  const parsed = sectionSchema.parse({
    id: formData.get("id"),
    title: formData.get("title"),
    subtitle: formData.get("subtitle") || null,
    description: formData.get("description") || null,
    kind: formData.get("kind"),
    sortOrder: formData.get("sortOrder") || 0,
    published: formData.get("published") ?? "false",
  });

  await db
    .update(sections)
    .set({
      title: parsed.title,
      subtitle: parsed.subtitle,
      description: parsed.description,
      kind: parsed.kind,
      sortOrder: parsed.sortOrder,
      published: parsed.published,
      updatedAt: new Date(),
    })
    .where(eq(sections.id, parsed.id));

  revalidatePath("/admin/sections");
  const sec = await db.query.sections.findFirst({
    where: eq(sections.id, parsed.id),
  });
  if (sec) revalidatePath(`/${sec.slug}`);
  revalidatePath("/");
  redirect(`/admin/sections/${parsed.id}?saved=1`);
}

const createSchema = z.object({
  title: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes only"),
  kind: z.enum([
    "about",
    "relationship",
    "poems",
    "interests",
    "pets",
    "gallery",
    "custom",
  ]),
});

export async function createSection(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Not authenticated");

  const parsed = createSchema.parse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    kind: formData.get("kind"),
  });

  const existing = await db.query.sections.findFirst({
    where: eq(sections.slug, parsed.slug),
  });
  if (existing) {
    redirect(`/admin/sections?error=slug-taken`);
  }

  const max = await db.query.sections.findFirst({
    orderBy: (s, { desc }) => desc(s.sortOrder),
  });

  const [created] = await db
    .insert(sections)
    .values({
      title: parsed.title,
      slug: parsed.slug,
      kind: parsed.kind,
      sortOrder: (max?.sortOrder ?? 0) + 1,
    })
    .returning();

  revalidatePath("/admin/sections");
  revalidatePath("/");
  redirect(`/admin/sections/${created!.id}`);
}

const dateOrNull = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => {
    if (!v) return null;
    const trimmed = v.trim();
    if (!trimmed) return null;
    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? null : d;
  });

const entrySchema = z.object({
  id: z.string().min(1),
  title: z.string().optional().nullable(),
  body: z.string().default(""),
  kind: z.enum(["paragraph", "poem", "caption", "quote"]),
  sortOrder: z.coerce.number().int().default(0),
  publishedAt: dateOrNull,
});

export async function saveEntry(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Not authenticated");

  const parsed = entrySchema.parse({
    id: formData.get("id"),
    title: formData.get("title") || null,
    body: formData.get("body") || "",
    kind: formData.get("kind"),
    sortOrder: formData.get("sortOrder") || 0,
    publishedAt: formData.get("publishedAt") || null,
  });

  await db
    .update(entries)
    .set({
      title: parsed.title,
      body: parsed.body,
      kind: parsed.kind,
      sortOrder: parsed.sortOrder,
      publishedAt: parsed.publishedAt,
      updatedAt: new Date(),
    })
    .where(eq(entries.id, parsed.id));

  const entry = await db.query.entries.findFirst({
    where: eq(entries.id, parsed.id),
  });
  if (entry) {
    const sec = await db.query.sections.findFirst({
      where: eq(sections.id, entry.sectionId),
    });
    if (sec) revalidatePath(`/${sec.slug}`);
  }

  revalidatePath("/admin/sections");
  redirect(`/admin/sections/${formData.get("sectionId")}?saved=1#entries`);
}

export async function createEntry(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Not authenticated");

  const sectionId = formData.get("sectionId") as string;
  const kind = (formData.get("kind") as string) || "paragraph";
  const title = (formData.get("title") as string) || null;
  const body = (formData.get("body") as string) || "";
  const publishedAt = dateOrNull.parse(formData.get("publishedAt") || null);

  const max = await db.query.entries.findFirst({
    where: eq(entries.sectionId, sectionId),
    orderBy: (e, { desc }) => desc(e.sortOrder),
  });

  const [created] = await db
    .insert(entries)
    .values({
      sectionId,
      kind: kind as "paragraph",
      title,
      body,
      publishedAt,
      sortOrder: (max?.sortOrder ?? 0) + 1,
    })
    .returning();

  const sec = await db.query.sections.findFirst({
    where: eq(sections.id, sectionId),
  });
  if (sec) revalidatePath(`/${sec.slug}`);

  revalidatePath("/admin/sections");
  redirect(`/admin/sections/${sectionId}?saved=1#entry-${created!.id}`);
}

export async function deleteEntry(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Not authenticated");

  const id = formData.get("id") as string;
  const sectionId = formData.get("sectionId") as string;

  const entry = await db.query.entries.findFirst({
    where: eq(entries.id, id),
  });

  await db.delete(entries).where(eq(entries.id, id));

  if (entry) {
    const sec = await db.query.sections.findFirst({
      where: eq(sections.id, entry.sectionId),
    });
    if (sec) revalidatePath(`/${sec.slug}`);
  }

  revalidatePath("/admin/sections");
  redirect(`/admin/sections/${sectionId}?deleted=1#entries`);
}
