import { auth } from "@/lib/auth";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { db } from "@/lib/db/client";
import { hiddenPaths } from "@/lib/pages";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const isAdmin =
    session?.user?.role === "admin" || session?.user?.role === "editor";
  // A database that is not ready must not take every page down with it.
  const hidden = await hiddenPaths(db).catch((): string[] => []);

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader isAdmin={isAdmin} hidden={hidden} />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
