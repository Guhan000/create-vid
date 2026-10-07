import createMDX from "@next/mdx";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Blog posts are MDX files in content/blog/, imported by app/blog/[slug].
  pageExtensions: ["ts", "tsx", "md", "mdx"],
  async redirects() {
    return [
      // Niche pages moved from /video-generators to /videos (2026-10-08).
      // Permanent, so search engines transfer the old URLs' ranking.
      {
        source: "/video-generators",
        destination: "/videos",
        permanent: true,
      },
      {
        source: "/video-generators/:slug",
        destination: "/videos/:slug",
        permanent: true,
      },
      {
        source: "/dashboard/create/moving-ai-video",
        destination: "/dashboard/create/faceless",
        permanent: false,
      },
      {
        source: "/dashboard/create/ugc",
        destination: "/dashboard/create/faceless",
        permanent: false,
      },
      {
        source: "/dashboard/create/stick",
        destination: "/dashboard/create/faceless",
        permanent: false,
      },
    ];
  },
};

// Plugins are named by string so the config stays serializable for Turbopack.
const withMDX = createMDX({
  options: {
    remarkPlugins: [["remark-gfm", {}]],
  },
});

export default withMDX(nextConfig);
