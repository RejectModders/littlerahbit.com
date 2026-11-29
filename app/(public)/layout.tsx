import { auth } from "@/lib/auth";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const isAdmin =
    session?.user?.role === "admin" || session?.user?.role === "editor";

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader isAdmin={isAdmin} />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
