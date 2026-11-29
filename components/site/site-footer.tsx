import Link from "next/link";

export function SiteFooter() {
  const year = new Date().getFullYear();
  const siteName = process.env.NEXT_PUBLIC_SITE_NAME ?? "littlerahbit.com";
  const repo = "https://github.com/RejectModders/littlerahbit.com";
  const linkClass =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full underline underline-offset-4";

  return (
    <footer className="bg-secondary border-orchid border-t-2 border-dashed">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col items-center gap-2 px-4 py-8 text-center">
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
            className={`${linkClass} text-primary font-bold`}
          >
            RejectModders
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
        </div>
      </div>
    </footer>
  );
}
