import {
  sqliteTable,
  text,
  integer,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { relations, sql } from "drizzle-orm";

import { RELATIONS } from "../profile-types";

// Millisecond timestamps, filled in by the database when a row omits them.
const createdNow = (name: string) =>
  integer(name, { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(cast(unixepoch('subsec') * 1000 as integer))`);

// ============================================================
//  Sign-in
// ============================================================

export const users = sqliteTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique().notNull(),
  emailVerified: integer("email_verified", { mode: "timestamp_ms" }),
  image: text("image"),
  passwordHash: text("password_hash"),
  // Raised on every password change. Sessions carrying an older number are refused.
  passwordVersion: integer("password_version").notNull().default(0),
  role: text("role", { enum: ["admin", "editor"] })
    .notNull()
    .default("admin"),
  createdAt: createdNow("created_at"),
});

// ============================================================
//  Site content
// ============================================================

export const sections = sqliteTable(
  "sections",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    subtitle: text("subtitle"),
    description: text("description"),
    kind: text("kind", {
      enum: [
        "about",
        "relationship",
        "poems",
        "interests",
        "pets",
        "gallery",
        "diary",
        "custom",
      ],
    })
      .notNull()
      .default("custom"),
    sortOrder: integer("sort_order").notNull().default(0),
    published: integer("published", { mode: "boolean" })
      .notNull()
      .default(true),
    headerImageId: text("header_image_id"),
    createdAt: createdNow("created_at"),
    updatedAt: createdNow("updated_at"),
  },
  (t) => [
    uniqueIndex("sections_slug_idx").on(t.slug),
    index("sections_sort_idx").on(t.sortOrder),
  ],
);

export const entries = sqliteTable(
  "entries",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    sectionId: text("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    kind: text("kind", {
      enum: ["paragraph", "poem", "caption", "quote"],
    })
      .notNull()
      .default("paragraph"),
    title: text("title"),
    body: text("body").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    /** The day picked for a diary draft, as yyyy-mm-dd. */
    draftDate: text("draft_date"),
    createdAt: createdNow("created_at"),
    updatedAt: createdNow("updated_at"),
  },
  (t) => [index("entries_section_idx").on(t.sectionId, t.sortOrder)],
);

export const media = sqliteTable(
  "media",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    filename: text("filename").notNull(),
    mime: text("mime").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    bytes: integer("bytes").notNull(),
    altText: text("alt_text"),
    caption: text("caption"),
    description: text("description"),
    folder: text("folder"),
    variants: text("variants", { mode: "json" })
      .$type<{ thumb: string; sm: string; md: string; lg: string }>()
      .notNull(),
    uploadedById: text("uploaded_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdNow("created_at"),
  },
  (t) => [
    index("media_created_idx").on(t.createdAt),
    index("media_folder_idx").on(t.folder),
  ],
);

export const entryMedia = sqliteTable(
  "entry_media",
  {
    entryId: text("entry_id")
      .notNull()
      .references(() => entries.id, { onDelete: "cascade" }),
    mediaId: text("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.entryId, t.mediaId] }),
    index("entry_media_entry_idx").on(t.entryId, t.sortOrder),
  ],
);

// One row per person or pet. The lists are only ever read whole, so they are JSON.
export const profiles = sqliteTable(
  "profiles",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    kind: text("kind", { enum: ["person", "pet"] }).notNull(),
    name: text("name").notNull(),
    relation: text("relation", { enum: RELATIONS }),
    // YYYY-MM-DD or empty: a calendar day, not a moment.
    birthday: text("birthday").notNull().default(""),
    description: text("description").notNull().default(""),
    memories: text("memories", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    dates: text("dates", { mode: "json" })
      .$type<{ label: string; date: string }[]>()
      .notNull()
      .default([]),
    traits: text("traits", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    facts: text("facts", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    createdAt: createdNow("created_at"),
    updatedAt: createdNow("updated_at"),
  },
  (t) => [index("profiles_kind_idx").on(t.kind, t.createdAt)],
);

// The first picture in the order is the main one.
export const profileMedia = sqliteTable(
  "profile_media",
  {
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    mediaId: text("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.profileId, t.mediaId] }),
    index("profile_media_media_idx").on(t.mediaId),
  ],
);

export const wishlistItems = sqliteTable(
  "wishlist_items",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    // Free text, so any currency or "about 20" works.
    price: text("price").notNull().default(""),
    category: text("category").notNull().default(""),
    purchased: integer("purchased", { mode: "boolean" })
      .notNull()
      .default(false),
    mediaId: text("media_id").references(() => media.id, {
      onDelete: "set null",
    }),
    createdAt: createdNow("created_at"),
    updatedAt: createdNow("updated_at"),
  },
  (t) => [index("wishlist_items_media_idx").on(t.mediaId)],
);

export const siteConfig = sqliteTable("site_config", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).notNull(),
  updatedAt: createdNow("updated_at"),
});

// ============================================================
//  Relations
// ============================================================

export const usersRelations = relations(users, ({ many }) => ({
  uploadedMedia: many(media),
}));

export const sectionsRelations = relations(sections, ({ many }) => ({
  entries: many(entries),
}));

export const entriesRelations = relations(entries, ({ one, many }) => ({
  section: one(sections, {
    fields: [entries.sectionId],
    references: [sections.id],
  }),
  media: many(entryMedia),
}));

export const mediaRelations = relations(media, ({ one, many }) => ({
  uploader: one(users, {
    fields: [media.uploadedById],
    references: [users.id],
  }),
  entries: many(entryMedia),
  profiles: many(profileMedia),
  wishes: many(wishlistItems),
}));

export const wishlistItemsRelations = relations(wishlistItems, ({ one }) => ({
  media: one(media, {
    fields: [wishlistItems.mediaId],
    references: [media.id],
  }),
}));

export const profilesRelations = relations(profiles, ({ many }) => ({
  media: many(profileMedia),
}));

export const profileMediaRelations = relations(profileMedia, ({ one }) => ({
  profile: one(profiles, {
    fields: [profileMedia.profileId],
    references: [profiles.id],
  }),
  media: one(media, {
    fields: [profileMedia.mediaId],
    references: [media.id],
  }),
}));

export const entryMediaRelations = relations(entryMedia, ({ one }) => ({
  entry: one(entries, {
    fields: [entryMedia.entryId],
    references: [entries.id],
  }),
  media: one(media, {
    fields: [entryMedia.mediaId],
    references: [media.id],
  }),
}));

// ============================================================
//  Inferred types
// ============================================================

export type Section = typeof sections.$inferSelect;
export type NewSection = typeof sections.$inferInsert;
export type Entry = typeof entries.$inferSelect;
export type NewEntry = typeof entries.$inferInsert;
export type Media = typeof media.$inferSelect;
export type NewMedia = typeof media.$inferInsert;
export type User = typeof users.$inferSelect;
export type SiteConfig = typeof siteConfig.$inferSelect;
