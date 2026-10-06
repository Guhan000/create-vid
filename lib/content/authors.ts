// Bylines for blog posts. Shown in the post header, the author card at the end
// of a post and the BlogPosting JSON-LD.

export type Author = {
  id: string;
  name: string;
  role: string;
  bio: string;
  /** Two-letter monogram for the avatar (no photo yet). */
  initials: string;
  links: { label: string; href: string }[];
};

export const AUTHORS = {
  author: {
    id: "author",
    name: "Author",
    role: "CreatVid",
    bio: "Builds CreatVid and runs its own faceless channels to test what actually holds attention on Shorts and TikTok.",
    initials: "A",
    links: [{ label: "X", href: "https://x.com/creatvidai" }],
  },
} as const satisfies Record<string, Author>;

export type AuthorId = keyof typeof AUTHORS;
