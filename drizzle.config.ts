import "@/lib/env";
import type { Config } from "drizzle-kit";

import { databasePath } from "./lib/db/open";

export default {
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: databasePath(),
  },
  strict: true,
  verbose: true,
} satisfies Config;
