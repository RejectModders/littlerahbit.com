import Link from "next/link";

export function SiteFooter() {
  const year = new Date().getFullYear();
  const siteName = process.env.NEXT_PUBLIC_SITE_NAME ?? "littlerahbit.com";
  const repo = "https://github.com/RejectModders/littlerahbit.com";

  return (
    <footer className="bg-muted/30 border-border/60 mt-24 border-t">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-3 px-4 py-12 text-center sm:px-6">
        <p className="text-foreground/85 text-base">
          made with{" "}
          <span className="text-primary">♡</span> by{" "}
          <Link
            href="https://rejectmodders.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="text-gradient-brand font-semibold underline-offset-4 hover:underline"
          >
            RejectModders
          </Link>
        </p>
        <p className="text-muted-foreground text-xs">
          © {year} {siteName} ·{" "}
          <Link
            href={repo}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground underline-offset-4 hover:underline"
          >
            source
          </Link>{" "}
          ·{" "}
          <Link
            href={`${repo}/issues`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground underline-offset-4 hover:underline"
          >
            issues
          </Link>
        </p>
      </div>
    </footer>
  );
}
