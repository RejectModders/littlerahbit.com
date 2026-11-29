import { ProfileList } from "@/components/site/profile-list";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "pets",
  description: "amanda's pets, their personalities and favourite memories.",
  alternates: { canonical: "/pets" },
};

export const dynamic = "force-dynamic";

export default function PetsPage() {
  return <ProfileList kind="pet" />;
}
