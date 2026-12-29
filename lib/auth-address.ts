const KNOWN =
  /^\/api\/auth\/(providers|session|csrf|signin(\/credentials)?|callback\/credentials|signout|error|verify-request)$/;

/**
 * Whether Auth.js can answer this request. It writes a long error to the log
 * for every address it does not know, and bots that look for secret files
 * send a lot of those.
 */
export const isAuthAddress = ({ method, url }: Request) =>
  method !== "HEAD" && KNOWN.test(new URL(url).pathname);
