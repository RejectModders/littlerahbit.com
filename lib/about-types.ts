// Shared by the server and the form, so keep Node imports out.

// The lists on the About Me page, in the order they are shown.
export const ABOUT_LISTS = [
  { key: "hobbies", title: "hobbies and interests", noun: "hobby", max: 200 },
  { key: "games", title: "favourite games", noun: "game", max: 200 },
  { key: "music", title: "favourite music", noun: "music pick", max: 200 },
  {
    key: "activities",
    title: "favourite activities",
    noun: "favourite activity",
    max: 200,
  },
  { key: "facts", title: "random facts", noun: "random fact", max: 500 },
] as const;

export type About = { intro: string } & Record<
  (typeof ABOUT_LISTS)[number]["key"],
  string[]
>;
