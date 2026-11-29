/** Runs once as the server starts, before it answers anything. */
export async function register() {
  // Written this way round so the edge build leaves the Node-only code out.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { requireAuthSecret } = await import("@/lib/auth-secret");
    if (process.env.NODE_ENV === "production") requireAuthSecret();
  }
}
