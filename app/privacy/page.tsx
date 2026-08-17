import { LegalPage } from "@/app/components/legal/LegalPage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy - CreatVid",
  description: "How CreatVid collects, uses, and protects account, generation, and connected YouTube data.",
};

const lastUpdated = "August 17, 2026";

export default function PrivacyPage(): React.ReactElement {
  return (
    <LegalPage
      title="Privacy Policy"
      description="This policy explains what CreatVid collects, why we collect it, and how we use it to provide AI video generation and social scheduling features."
      lastUpdated={lastUpdated}
      sections={[
        {
          title: "Information We Collect",
          body: (
            <>
              <p>
                We collect account information such as your name, email address, avatar, authentication identifiers, credit balance, and subscription or plan status.
              </p>
              <p>
                We also process content you provide or generate in CreatVid, including prompts, scripts, voice settings, generated images, generated videos, captions, scheduling metadata, and uploaded or connected media assets.
              </p>
            </>
          ),
        },
        {
          title: "Google And YouTube Data",
          body: (
            <>
              <p>
                If you connect a YouTube account, CreatVid requests permission to identify the connected Google account and upload videos to YouTube on your behalf. The current requested YouTube scope is <code>https://www.googleapis.com/auth/youtube.upload</code>.
              </p>
              <p>
                We may store your connected account name, email address, profile image, granted scopes, encrypted access token, encrypted refresh token, token expiration time, scheduled post details, upload status, and resulting YouTube video URL.
              </p>
              <p>
                CreatVid uses Google user data only to provide user-facing connected-account and YouTube upload features. CreatVid does not sell Google user data. Our use and transfer of information received from Google APIs is intended to comply with the Google API Services User Data Policy, including Limited Use requirements.
              </p>
            </>
          ),
        },
        {
          title: "How We Use Information",
          body: (
            <>
              <p>
                We use information to authenticate users, generate scripts and media, render videos, maintain video history, track credits, schedule social posts, upload videos to connected platforms, provide support, protect the service, and improve reliability.
              </p>
              <p>
                AI generation requests may be processed by service providers used for script generation, voice generation, image generation, video generation, rendering, storage, and transcription.
              </p>
            </>
          ),
        },
        {
          title: "Service Providers",
          body: (
            <p>
              CreatVid relies on infrastructure and AI providers such as Supabase, Cloudflare, Cloudflare R2, AWS/Remotion, OpenAI, ElevenLabs, Replicate, Google/YouTube APIs, and stock media APIs where enabled. These providers process data only as needed to operate the requested features.
            </p>
          ),
        },
        {
          title: "Retention And Deletion",
          body: (
            <>
              <p>
                We retain account, credit, generation, and scheduling records for as long as needed to provide the service, troubleshoot issues, comply with obligations, and maintain user history.
              </p>
              <p>
                You can disconnect a YouTube account from the Schedule Post dashboard. Disconnecting removes the stored connected-account row and encrypted tokens from CreatVid. You may also request account or content deletion by contacting support.
              </p>
            </>
          ),
        },
        {
          title: "Security",
          body: (
            <p>
              We use access controls, row-level security, server-side secrets, encrypted token storage, and least-necessary OAuth scopes. No internet service can be guaranteed perfectly secure, but we design CreatVid to limit access to user-owned records and sensitive tokens.
            </p>
          ),
        },
        {
          title: "Your Choices",
          body: (
            <p>
              You can choose not to connect a YouTube account, disconnect a connected YouTube account, cancel scheduled posts before they are processed, revoke CreatVid access in your Google Account settings, or request deletion by contacting support.
            </p>
          ),
        },
      ]}
    />
  );
}
