import { SidebarNav } from "@/components/admin/sidebar-nav";
import { auth } from "@/lib/auth";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The proxy middleware already redirects unauthenticated users to /admin/login
  // before this layout renders. If we reach here, the user is signed in.
  const session = await auth();

  return (
    <div className="bg-muted/20 flex min-h-screen flex-col md:flex-row">
      <SidebarNav
        user={{
          email: session?.user?.email ?? "",
          name: session?.user?.name ?? "Admin",
        }}
      />
      <main className="min-w-0 flex-1 px-4 pt-4 pb-16 sm:px-10 sm:pt-10">
        <div className="mx-auto w-full max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
