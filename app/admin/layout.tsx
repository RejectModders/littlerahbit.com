import { AdminNav } from "@/components/admin/admin-nav";
import { auth } from "@/lib/auth";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "admin",
  description: "the private side of the site.",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Also wraps the sign-in page, which gets no menu. Each page checks the
  // session itself.
  const session = await auth();

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {session?.user ? <AdminNav /> : null}
      <main className="min-w-0 flex-1 px-4 pt-2 pb-28 md:px-8 md:pt-8 md:pb-12">
        {children}
      </main>
    </div>
  );
}
