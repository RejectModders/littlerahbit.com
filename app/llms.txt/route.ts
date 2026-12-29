import { siteName, siteUrl } from "@/lib/utils";

import sitemap from "../sitemap";

// A short map of the site for AI apps (llmstxt.org). The words are fixed, so
// nothing written in the admin, such as a friend's name, can end up in here.
const PAGES: Record<string, string> = {
  "/": "the front page, with links to the others",
  "/diary": "little notes about everyday life",
  "/gallery": "pictures sorted into albums",
  "/people": "favourite people and shared memories",
  "/pets": "the pets and their personalities",
  "/about-me": "hobbies, favourite games, music and random facts",
  "/socials": "links to other places online",
  "/wishlist": "a list of things to dream about",
};

export const dynamic = "force-dynamic";

export async function GET() {
  // The sitemap already leaves out the pages she has hidden.
  const links = (await sitemap()).flatMap(({ url }) => {
    const path = url.slice(siteUrl.length);
    const name = path === "/" ? "home" : path.slice(1).replace("-", " ");
    return PAGES[path] ? [`- [${name}](${url}): ${PAGES[path]}`] : [];
  });
  const text = `# ${siteName}

> a small personal site: photos, a diary, pets, favourite things and a wishlist.

## pages

${links.join("\n")}
`;
  return new Response(text, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
