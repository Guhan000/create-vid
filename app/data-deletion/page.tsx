import { LegalPage } from "@/app/components/legal/LegalPage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Data Deletion - CreatVid",
  description: "How to disconnect YouTube and request deletion of CreatVid account, content, and social scheduling data.",
};

const lastUpdated = "August 17, 2026";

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
              Sign in to CreatVid, open the Schedule Post dashboard, find your connected YouTube account, and select Disconnect. This removes the stored connected-account record and encrypted YouTube tokens from CreatVid.
            </p>
          ),
        },
        {
          title: "Revoke Google Access",
          body: (
            <p>
              You can also revoke CreatVid from your Google Account permissions page. After revocation, CreatVid can no longer refresh YouTube access tokens, and future scheduled uploads for that account may fail until you reconnect.
            </p>
          ),
        },
        {
          title: "Delete Scheduled Posts",
          body: (
            <p>
              Scheduled posts can be cancelled from the Schedule Post dashboard before they are processed. Published YouTube videos should be managed from YouTube Studio after upload.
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
              We aim to respond to deletion requests within a reasonable period. Some records may be retained where required for security, abuse prevention, legal compliance, accounting, backups, or dispute resolution.
            </p>
          ),
        },
      ]}
    />
  );
}
