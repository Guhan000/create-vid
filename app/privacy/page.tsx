import { LegalPage } from "@/app/components/legal/LegalPage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy - CreatVid",
  description:
    "How CreatVid collects, uses, shares, protects, retains, and deletes account, video, and connected Google and YouTube data.",
};

const lastUpdated = "September 20, 2026";

export default function PrivacyPage(): React.ReactElement {
  return (
    <LegalPage
      title="Privacy Policy"
      description="This policy explains how CreatVid handles information when you use our AI video creation tools, account features, and optional YouTube connection."
      lastUpdated={lastUpdated}
      sections={[
        {
          title: "Information We Collect",
          body: (
            <>
              <p>
                When you create an account, we receive your email address and account identifiers, and, if provided by your sign-in provider, your name and profile image. We keep information needed to manage your account, credits, and plan status.
              </p>
              <p>
                We process the prompts, scripts, voice settings, generated images and videos, captions, media assets, and other content you submit or create. If you schedule a post, we also store its title, description, chosen visibility, scheduled time, status, and upload result so you can manage and review it.
              </p>
              <p>
                We use authentication cookies to keep you signed in and a short-lived cookie to protect the YouTube connection process. Our service providers may also process technical information needed to deliver and secure the service, such as request and error data.
              </p>
            </>
          ),
        },
        {
          title: "Google Sign-In And YouTube Data We Access",
          body: (
            <>
              <p>
                If you choose Google Sign-In, our authentication provider receives your Google account identifier, email address, and available name and profile image to create and authenticate your CreatVid account. Signing in does not connect your YouTube account or authorize uploads.
              </p>
              <p>
                CreatVid uses YouTube API Services when you separately choose to connect YouTube. We request <code>https://www.googleapis.com/auth/youtube.upload</code> to upload videos on your behalf, and <code>openid</code>, <code>email</code>, and <code>profile</code> to identify the connected Google account. We do not request your Google or YouTube password, access your YouTube video library, or read your private videos.
              </p>
              <p>For a connected YouTube account, we access and store:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>the Google account identifier, display name, email address, and profile image returned by Google;</li>
                <li>the permissions you granted, encrypted access and refresh tokens, and token expiration time; and</li>
                <li>the upload status, YouTube video identifier, and video URL returned when we upload a video you scheduled.</li>
              </ul>
            </>
          ),
        },
        {
          title: "How We Use Google And YouTube Data",
          body: (
            <>
              <p>
                We use the connected account details to show you which Google account is connected. We use the tokens to maintain that connection and upload only the CreatVid video you selected, with the title, description, scheduled time, and public, unlisted, or private visibility you chose. We keep the upload result so you can see the post status and link in your CreatVid scheduling history.
              </p>
              <p>
                We do not use information received from Google APIs for advertising, marketing email, newsletters, credit decisions, or training or improving AI models. We do not sell it. CreatVid&apos;s use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" className="text-cv-accent underline underline-offset-2">Google API Services User Data Policy</a>, including its Limited Use requirements. Your use of YouTube is also subject to the <a href="https://www.youtube.com/t/terms" className="text-cv-accent underline underline-offset-2">YouTube Terms of Service</a>; see <a href="https://policies.google.com/privacy" className="text-cv-accent underline underline-offset-2">Google&apos;s Privacy Policy</a> for Google&apos;s own practices.
              </p>
            </>
          ),
        },
        {
          title: "How We Use Information",
          body: (
            <>
              <p>
                We use your account and content data to provide the services you request: sign-in, script and media generation, voiceovers, rendering, video history, credits, support, and optional YouTube scheduling and uploads. We also use service and error data to protect the service and address reliability problems.
              </p>
              <p>
                We use your email address to respond to support requests and send necessary account or service notifications. If we offer an optional newsletter or product email updates, we will send them only if you choose to receive them and provide a way to unsubscribe. Connecting Google or YouTube does not sign you up for marketing email.
              </p>
            </>
          ),
        },
        {
          title: "When We Share Information",
          body: (
            <>
              <p>
                We do not sell your personal information. We share only the information needed with service providers that help operate features you request, including Supabase for authentication and database storage, Cloudflare and Cloudflare R2 for hosting and media storage, AWS/Remotion for rendering, and OpenAI, ElevenLabs, and Replicate for the relevant AI, voice, and media tasks. Stock media providers may receive search requests when those features are used.
              </p>
              <p>
                Google account details and encrypted tokens are stored with our database provider, Supabase. When you schedule a YouTube upload, we send the selected video and its title, description, timing, and visibility to Google/YouTube. We do not send Google account data to our AI generation providers. We disclose Google user data to other parties only where needed to provide the connected feature, protect the service, or comply with law. Access by our personnel is limited to what is necessary for security, support you request, or legal obligations. We do not share Google user data with advertising platforms, data brokers, or information resellers.
              </p>
            </>
          ),
        },
        {
          title: "Data Retention And Deletion",
          body: (
            <>
              <p>
                We store personal information for a period consistent with the purpose for which it was collected. Account, generation, media, and scheduling records are retained while your account is active and they are needed to provide your history and requested services. We may keep limited records longer when needed for security, dispute resolution, or legal obligations. When the applicable retention period ends, we delete or de-identify the data; copies in backups may remain until the normal backup cycle expires.
              </p>
              <p>
                We retain the connected Google account record and encrypted tokens only while the YouTube connection is needed. We periodically recheck the connection and remove its stored Google data if access has been revoked. Disconnecting from the Schedule Post dashboard revokes the connection with Google and removes that account record, its profile details, permissions, stored tokens, and stored YouTube upload identifiers and links from CreatVid. Your own generated videos and scheduling history may remain in your CreatVid account after disconnecting. You can request their deletion separately. Removing data from CreatVid does not delete videos already published on YouTube; manage those in YouTube Studio.
              </p>
              <p>
                To request deletion of your account, generated content, scheduling history, or other personal data, email <a href="mailto:support@creatvid.com" className="text-cv-accent underline underline-offset-2">support@creatvid.com</a> from your account email and tell us what you want removed. We may need to verify your identity before processing the request. We process requests to delete stored YouTube API data as soon as possible and within seven calendar days of your request. For more detail, see our <a href="/data-deletion" className="text-cv-accent underline underline-offset-2">Data Deletion page</a>.
              </p>
            </>
          ),
        },
        {
          title: "Security",
          body: (
            <p>
              Security procedures are in place to protect the confidentiality of your data. We use encrypted connections when information is transmitted, encrypt stored YouTube access and refresh tokens, keep service secrets on the server, and use access controls and database row-level security to restrict access to account records. We request only the Google permissions needed for the connected feature. No online service can guarantee absolute security.
            </p>
          ),
        },
        {
          title: "Your Choices And Contact",
          body: (
            <p>
              You can use CreatVid without connecting YouTube, disconnect a connected account in the Schedule Post dashboard, and cancel a pending scheduled post before it is processed. You can also revoke CreatVid&apos;s Google access in your <a href="https://security.google.com/settings/security/permissions" className="text-cv-accent underline underline-offset-2">Google Account security settings</a>. We periodically check for revoked access and remove the related Google data; you may contact us to request immediate review. To ask about our privacy practices or request access, correction, or deletion of your information, email <a href="mailto:support@creatvid.com" className="text-cv-accent underline underline-offset-2">support@creatvid.com</a>.
            </p>
          ),
        },
        {
          title: "Changes To This Policy",
          body: (
            <p>
              We may update this policy as CreatVid changes. We will post the revised policy here with a new update date. If a change materially affects how we use Google data, we will seek any consent required before applying that change.
            </p>
          ),
        },
      ]}
    />
  );
}
