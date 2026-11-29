// Shared by the server and the form, so keep Node imports out.
export const PLATFORMS = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  twitch: "Twitch",
  discord: "Discord",
  steam: "Steam",
  spotify: "Spotify",
  pinterest: "Pinterest",
  tumblr: "Tumblr",
  snapchat: "Snapchat",
  x: "X",
  other: "Other",
} as const;

export type Platform = keyof typeof PLATFORMS;

export type SocialAccount = { platform: Platform; name: string; url: string };
