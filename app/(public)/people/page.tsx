import { ProfileList } from "@/components/site/profile-list";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Friends & Boyfriend" };

export const dynamic = "force-dynamic";

export default function PeoplePage() {
  return <ProfileList kind="person" />;
}
