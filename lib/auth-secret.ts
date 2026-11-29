/** The value in .env.example, which is public and so protects nothing. */
const PLACEHOLDER = "replace-me-with-a-long-random-string";

/** Why this secret must not sign sessions, or null when it can. */
export function authSecretProblem(secret: string | undefined) {
  const fix = "Set it to the output of: openssl rand -base64 32";
  if (!secret) return `AUTH_SECRET is not set. ${fix}`;
  if (secret === PLACEHOLDER) {
    return `AUTH_SECRET is still the example value. ${fix}`;
  }
  if (secret.length < 32) {
    return `AUTH_SECRET is shorter than 32 characters. ${fix}`;
  }
  return null;
}

/** Stops the server rather than let it sign sessions with a weak secret. */
export function requireAuthSecret() {
  const problem = authSecretProblem(process.env.AUTH_SECRET);
  if (problem) {
    console.error(`Not starting: ${problem}`);
    process.exit(1);
  }
}
