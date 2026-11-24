import { LegalPage } from "@/app/components/legal/LegalPage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/data-deletion" },
  title: "Data Deletion - CreatVid",
  description: "How to disconnect social platforms and request deletion of CreatVid account, content, and scheduling data.",
};

const lastUpdated = "November 13, 2026";

export default function DataDeletionPage(): React.ReactElement {
  return (
    <LegalPage
      title="Data Deletion"
      description="Use this page to remove connected YouTube, Facebook, Instagram, Threads, or TikTok access and request deletion of CreatVid account or content data."
      lastUpdated={lastUpdated}
      sections={[
        {
          title: "Disconnect A Social Account",
          body: (
            <p>
              Sign in to CreatVid, open the Schedule Post dashboard, find the connected YouTube, Facebook, Instagram, Threads, or TikTok account, and select Disconnect. CreatVid asks that provider to revoke access when supported and removes the connected-account record, encrypted tokens, profile details, and stored external post identifiers and links. If several Facebook Pages were authorized together, disconnecting one Page removes only that Page from CreatVid; disconnecting the final Page also asks Meta to revoke the Facebook authorization.
            </p>
          ),
        },
        {
          title: "Revoke Access At The Provider",
          body: (
            <p>
              You can also revoke CreatVid from Google, Facebook, Instagram, Threads, or TikTok&apos;s own app-permission settings. This stops future provider access, but it may not immediately remove the copy already stored in CreatVid. Disconnect in CreatVid or email <a href="mailto:support@creatvid.com" className="text-cv-accent underline underline-offset-2">support@creatvid.com</a> from your account email to request removal.
            </p>
          ),
        },
        {
          title: "Delete Scheduled Posts",
          body: (
            <p>
              Scheduled posts can be cancelled from the Schedule Post dashboard before they are processed. Cancelling does not erase its CreatVid history record. Published videos must be managed on YouTube, Facebook, Instagram, Threads, or TikTok after publishing; deleting CreatVid data does not remove provider-hosted content.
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
              We process requests to delete stored connected-platform API data as soon as possible and aim to complete them within seven calendar days. Some records may be retained where required for security, abuse prevention, legal compliance, accounting, backups, or dispute resolution.
            </p>
          ),
        },
      ]}
    />
  );
}
