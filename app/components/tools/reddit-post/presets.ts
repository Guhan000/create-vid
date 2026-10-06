import type { RedditPostData } from "./RedditPostCard";

// Starting posts for the generator's "Try an example" button. Original,
// invented stories in the usual Reddit-story styles; no real posts or users.

export const DEFAULT_POST: RedditPostData = {
  subreddit: "AmItheAsshole",
  username: "quiet_roommate_22",
  avatar: null,
  timeAgo: "7h ago",
  title: "AITA for telling my roommate I know about the secret business she runs out of our kitchen?",
  body: "For six months I thought she was just really into baking. Then a stranger knocked on our door at 2am asking for \"the usual\"...",
  showBody: true,
  upvotes: 24800,
  comments: 3100,
  awards: true,
  theme: "dark",
};

export const EXAMPLE_POSTS: Omit<RedditPostData, "avatar" | "theme">[] = [
  {
    subreddit: "AmItheAsshole",
    username: "quiet_roommate_22",
    timeAgo: "7h ago",
    title: DEFAULT_POST.title,
    body: DEFAULT_POST.body,
    showBody: true,
    upvotes: 24800,
    comments: 3100,
    awards: true,
  },
  {
    subreddit: "pettyrevenge",
    username: "parking_spot_karma",
    timeAgo: "3h ago",
    title: "My neighbor kept parking in my spot, so I followed the HOA rules exactly",
    body: "Our HOA has a 47-page rulebook. My neighbor didn't think anyone had read it. I had.",
    showBody: true,
    upvotes: 15200,
    comments: 842,
    awards: false,
  },
  {
    subreddit: "TrueOffMyChest",
    username: "throwaway_wedding_ring",
    timeAgo: "12h ago",
    title: "I found my dad's second family on a DNA test website",
    body: "",
    showBody: false,
    upvotes: 41300,
    comments: 5600,
    awards: true,
  },
  {
    subreddit: "AskReddit",
    username: "night_shift_nurse",
    timeAgo: "1d ago",
    title: "Night shift workers, what's the creepiest thing that's happened at 3am?",
    body: "",
    showBody: false,
    upvotes: 68900,
    comments: 12400,
    awards: true,
  },
  {
    subreddit: "MaliciousCompliance",
    username: "it_guy_finally_quit",
    timeAgo: "5h ago",
    title: "Boss said \"do exactly what the ticket says.\" So I did, for a week.",
    body: "The ticket said to reboot the server every time anyone reported it was slow. Every time.",
    showBody: true,
    upvotes: 9700,
    comments: 615,
    awards: false,
  },
];

/** Text sent to the gameplay create page when someone turns the post into a video. */
export function postToBrief(post: RedditPostData): string {
  const sub = post.subreddit.replace(/^r\//i, "").trim();
  const parts = [`Reddit story from r/${sub || "AskReddit"}: ${post.title.trim()}`];
  if (post.showBody && post.body.trim()) parts.push(post.body.trim());
  return parts.join("\n\n").slice(0, 1200);
}
