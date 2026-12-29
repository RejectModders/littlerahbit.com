import Link from "next/link";

import { EVEN_GRID, EVEN_ITEM } from "@/components/site/page-frame";
import { listCustomPages } from "@/lib/custom-pages";
import { db } from "@/lib/db/client";
import { cn, siteName } from "@/lib/utils";

export async function SiteFooter() {
  const year = new Date().getFullYear();
  const repo = "https://github.com/RejectModders/littlerahbit.com";
  const linkClass =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full underline underline-offset-4";
  // A database that is not ready must not take every page down with it.
  const pages = await listCustomPages(db, { publicOnly: true }).catch(() => []);

  return (
    <footer className="bg-secondary border-orchid border-t-2 border-dashed">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col items-center gap-2 px-4 py-8 text-center">
        {pages.length > 0 ? (
          <nav
            aria-labelledby="more-pages"
            className="mb-6 flex w-full max-w-[640px] flex-col gap-3"
          >
            <h2 id="more-pages" className="text-3xl font-bold">
              more pages
            </h2>
            <ul className={EVEN_GRID}>
              {pages.map((page) => (
                <li key={page.id} className={EVEN_ITEM}>
                  <Link
                    href={`/${page.slug}`}
                    className="bg-card border-border text-heading flex h-full min-h-12 items-center justify-center rounded-full border px-5 py-2 font-bold wrap-anywhere hover:shadow-lg"
                  >
                    {page.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        <p className="font-script text-heading text-3xl font-bold">
          thanks for stopping by, come back soon
        </p>
        <p>
          made with <span aria-hidden="true">♡</span>
          <span className="sr-only">love</span> by{" "}
          <Link
            href="https://rejectmodders.dev"
            target="_blank"
            rel="noopener noreferrer"
            className={cn(linkClass, "text-primary font-bold")}
          >
            rejectmodders
          </Link>
        </p>
        <div className="text-muted-foreground flex flex-wrap items-center justify-center gap-x-4 text-sm">
          <p>
            © {year} {siteName}
          </p>
          <Link
            href={repo}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            source
          </Link>
          <Link
            href={`${repo}/issues`}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            issues
          </Link>
          <a href="/llms.txt" className={linkClass}>
            llms.txt
          </a>
        </div>
      </div>
    </footer>
  );
}
