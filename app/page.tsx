import { CreatVidLanding } from "./components/landing/CreatVidLanding";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types/database";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

/** Organization + WebSite entities so search engines know the brand, logo and site name. */
const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png` },
      email: "support@creatvid.com",
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      url: SITE_URL,
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Web",
      description: SITE_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
}).replace(/</g, "\\u003c");

export default async function Home(): Promise<React.ReactElement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let landingUser: { displayName: string; avatarUrl: string | null } | null =
    null;

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, email, avatar_url")
      .eq("id", user.id)
      .maybeSingle() as {
      data: Pick<Profile, "full_name" | "email" | "avatar_url"> | null;
    };

    landingUser = {
      displayName: profile?.full_name ?? user.email ?? "User",
      avatarUrl: profile?.avatar_url ?? null,
    };
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <CreatVidLanding user={landingUser} />
    </>
  );
}
