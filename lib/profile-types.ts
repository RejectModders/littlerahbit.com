// Shared by the server and the forms, so keep Node imports out.
export const RELATIONS = ["boyfriend", "friend", "family"] as const;

export type ProfileKind = "person" | "pet";

// Keyed by the address segment used in the admin area and on the site.
export const PROFILE_PAGES = {
  people: { kind: "person", heading: "my people" },
  pets: { kind: "pet", heading: "my pets" },
} as const;

export type ProfilePageName = keyof typeof PROFILE_PAGES;

export const isProfilePage = (name: string): name is ProfilePageName =>
  Object.hasOwn(PROFILE_PAGES, name);

export const profilePageOf = (kind: ProfileKind): ProfilePageName =>
  kind === "pet" ? "pets" : "people";
