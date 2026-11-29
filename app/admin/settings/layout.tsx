import { requireAdmin } from "@/lib/session";

// The page runs in the browser, so the session is checked here.
export default async function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();
  return children;
}
