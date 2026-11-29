import { SidebarNav } from "@/components/admin/sidebar-nav";
import { auth } from "@/lib/auth";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Also wraps the sign-in page, which gets no menu. Each page checks the
  // session itself.
  const session = await auth();

  return (
    <div className="bg-muted/20 flex min-h-screen flex-col md:flex-row">
      {session?.user ? (
        <SidebarNav user={{ name: session.user.name ?? "Admin" }} />
      ) : null}
      <main className="min-w-0 flex-1 px-4 pt-4 pb-16 sm:px-10 sm:pt-10">
        <div className="mx-auto w-full max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
