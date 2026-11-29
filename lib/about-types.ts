// Shared by the server and the form, so keep Node imports out.

// The lists on the About Me page, in the order they are shown.
export const ABOUT_LISTS = [
  { key: "hobbies", title: "Hobbies and interests", noun: "hobby", max: 200 },
  { key: "games", title: "Favourite games", noun: "game", max: 200 },
  { key: "music", title: "Favourite music", noun: "music pick", max: 200 },
  {
    key: "activities",
    title: "Favourite activities",
    noun: "favourite activity",
    max: 200,
  },
  { key: "facts", title: "Random facts", noun: "random fact", max: 500 },
] as const;

export type About = { intro: string } & Record<
  (typeof ABOUT_LISTS)[number]["key"],
  string[]
>;
