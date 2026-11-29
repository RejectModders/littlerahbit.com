import { ProfileList } from "@/components/site/profile-list";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "friends & boyfriend",
  description: "amanda's favourite people and the memories made with them.",
  alternates: { canonical: "/people" },
};

export const dynamic = "force-dynamic";

export default function PeoplePage() {
  return <ProfileList kind="person" />;
}
