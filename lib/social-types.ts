// Shared by the server and the form, so keep Node imports out.
export const PLATFORMS = {
  instagram: "instagram",
  tiktok: "tiktok",
  youtube: "youtube",
  twitch: "twitch",
  discord: "discord",
  steam: "steam",
  spotify: "spotify",
  pinterest: "pinterest",
  tumblr: "tumblr",
  snapchat: "snapchat",
  x: "x",
  other: "other",
} as const;

export type Platform = keyof typeof PLATFORMS;

export type SocialAccount = { platform: Platform; name: string; url: string };
