import { ProfileList } from "@/components/site/profile-list";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Pets" };

export const dynamic = "force-dynamic";

export default function PetsPage() {
  return <ProfileList kind="pet" />;
}
