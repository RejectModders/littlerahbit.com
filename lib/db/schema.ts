import {
  pgTable,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ============================================================
//  Auth.js v5 standard tables
// ============================================================

export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique().notNull(),
  emailVerified: timestamp("email_verified", { mode: "date" }),
  image: text("image"),
  passwordHash: text("password_hash"),
  role: text("role", { enum: ["admin", "editor"] })
    .notNull()
    .default("admin"),
  createdAt: timestamp("created_at", { mode: "date" })
    .notNull()
    .defaultNow(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (a) => [
    primaryKey({ columns: [a.provider, a.providerAccountId] }),
    index("accounts_user_id_idx").on(a.userId),
  ]
);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (vt) => [primaryKey({ columns: [vt.identifier, vt.token] })]
);

// ============================================================
//  Site content
// ============================================================

export const sections = pgTable(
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
        "custom",
      ],
    })
      .notNull()
      .default("custom"),
    sortOrder: integer("sort_order").notNull().default(0),
    published: boolean("published").notNull().default(true),
    headerImageId: text("header_image_id"),
    createdAt: timestamp("created_at", { mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("sections_slug_idx").on(t.slug),
    index("sections_sort_idx").on(t.sortOrder),
  ]
);

export const entries = pgTable(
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
    publishedAt: timestamp("published_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("entries_section_idx").on(t.sectionId, t.sortOrder),
  ]
);

export const media = pgTable(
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
    folder: text("folder"),
    variants: jsonb("variants")
      .$type<{ thumb: string; sm: string; md: string; lg: string }>()
      .notNull(),
    uploadedById: text("uploaded_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("media_created_idx").on(t.createdAt),
    index("media_folder_idx").on(t.folder),
  ]
);

export const entryMedia = pgTable(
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
  ]
);

export const siteConfig = pgTable("site_config", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" })
    .notNull()
    .defaultNow(),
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
