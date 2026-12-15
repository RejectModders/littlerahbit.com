/** Runs once as the server starts, before it answers anything. */
export async function register() {
  // Written this way round so the edge build leaves the Node-only code out.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { requireAuthSecret } = await import("@/lib/auth-secret");
    // Next never calls this during `next build`, only when a server starts.
    if (process.env.NODE_ENV === "production") {
      requireAuthSecret();
      const { prepareDatabase } = await import("@/lib/db/prepare");
      try {
        prepareDatabase();
      } catch {
        // The script printed why above.
        console.error("Not starting: the database could not be prepared.");
        process.exit(1);
      }
    }
  }
}
