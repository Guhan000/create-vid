import { LegalPage } from "@/app/components/legal/LegalPage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Data Deletion - CreatVid",
  description: "How to disconnect YouTube and request deletion of CreatVid account, content, and social scheduling data.",
};

const lastUpdated = "September 20, 2026";

export default function DataDeletionPage(): React.ReactElement {
  return (
    <LegalPage
      title="Data Deletion"
      description="Use this page to understand how to remove connected YouTube access and request deletion of CreatVid account or content data."
      lastUpdated={lastUpdated}
      sections={[
        {
          title: "Disconnect YouTube",
          body: (
            <p>
              Sign in to CreatVid, open the Schedule Post dashboard, find your connected YouTube account, and select Disconnect. CreatVid revokes the connection with Google and removes the connected-account record, encrypted tokens, and stored YouTube upload identifiers and links.
            </p>
          ),
        },
        {
          title: "Revoke Google Access",
          body: (
            <p>
              You can also revoke CreatVid from your <a href="https://security.google.com/settings/security/permissions" className="text-cv-accent underline underline-offset-2">Google Account security settings</a>. This stops future access to your Google account. CreatVid periodically checks for revoked access and removes the related stored Google data. Email <a href="mailto:support@creatvid.com" className="text-cv-accent underline underline-offset-2">support@creatvid.com</a> from your account email if you want an immediate review or to request deletion of other CreatVid data.
            </p>
          ),
        },
        {
          title: "Delete Scheduled Posts",
          body: (
            <p>
              Scheduled posts can be cancelled from the Schedule Post dashboard before they are processed. Cancelling a post does not erase its CreatVid history record. Published YouTube videos should be managed from YouTube Studio after upload; deleting CreatVid data does not remove videos from YouTube.
            </p>
          ),
        },
        {
          title: "Request Account Or Content Deletion",
          body: (
            <p>
              To request deletion of account data, generated videos, prompts, scripts, social scheduling records, or support records, email support@creatvid.com from the email address associated with your account. Include the type of data you want deleted and any relevant account details.
            </p>
          ),
        },
        {
          title: "Processing Time",
          body: (
            <p>
              We process requests to delete stored YouTube API data as soon as possible and within seven calendar days of your request. We aim to respond to other deletion requests within a reasonable period. Some non-Google records may be retained where required for security, abuse prevention, legal compliance, accounting, backups, or dispute resolution.
            </p>
          ),
        },
      ]}
    />
  );
}
