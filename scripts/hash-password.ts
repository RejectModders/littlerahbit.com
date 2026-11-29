import "@/lib/env";
import { hash } from "bcryptjs";
import { z } from "zod";

const schema = z.object({
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const parsed = schema.safeParse({
  password: process.argv[2] ?? process.env.PASSWORD,
});

if (!parsed.success) {
  console.error("Usage: pnpm hash-password <password>");
  console.error("Or set PASSWORD=<password> in the env.");
  console.error(parsed.error.issues);
  process.exit(1);
}

const hashValue = await hash(parsed.data.password, 12);
console.log(hashValue);
