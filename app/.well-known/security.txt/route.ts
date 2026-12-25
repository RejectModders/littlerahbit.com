// Where to report a security problem (RFC 9116). The site's domain takes no
// mail, so this is the private form SECURITY.md points to.
const REPO = "https://github.com/RejectModders/littlerahbit.com";
const HALF_A_YEAR = 182 * 24 * 60 * 60 * 1000;

// The file must name a date it is good until, so it is made on each visit.
export const dynamic = "force-dynamic";

export function GET() {
  const lines = [
    `Contact: ${REPO}/security/advisories/new`,
    `Expires: ${new Date(Date.now() + HALF_A_YEAR).toISOString()}`,
    `Policy: ${REPO}/blob/main/SECURITY.md`,
    "Preferred-Languages: en",
  ];
  return new Response(`${lines.join("\n")}\n`, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
