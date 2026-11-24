import { LegalPage } from "@/app/components/legal/LegalPage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/terms" },
  title: "Terms of Service - CreatVid",
  description: "Terms for using CreatVid's AI video generation and social scheduling features.",
};

const lastUpdated = "November 13, 2026";

export default function TermsPage(): React.ReactElement {
  return (
    <LegalPage
      title="Terms of Service"
      description="These terms describe the basic rules for using CreatVid. If you use CreatVid, you agree to use the service responsibly and only for lawful purposes."
      lastUpdated={lastUpdated}
      sections={[
        {
          title: "Use Of The Service",
          body: (
            <p>
              CreatVid provides tools for generating scripts, voiceovers, images, videos, captions, rendered exports, and social scheduling workflows. You are responsible for the prompts, instructions, uploaded materials, generated outputs, and scheduled posts you create through the service.
            </p>
          ),
        },
        {
          title: "Accounts",
          body: (
            <p>
              You must provide accurate account information and keep your login credentials secure. You are responsible for activity under your account, including connected social accounts and scheduled publishes.
            </p>
          ),
        },
        {
          title: "Acceptable Use",
          body: (
            <p>
              Do not use CreatVid to create, upload, or distribute unlawful, infringing, deceptive, abusive, harmful, or platform-violating content. You must follow applicable laws and the terms of every third-party platform you connect.
            </p>
          ),
        },
        {
          title: "Content And Outputs",
          body: (
            <p>
              You retain responsibility for reviewing generated content before publishing it. AI outputs may be inaccurate, incomplete, similar to other outputs, or unsuitable for a particular use. You should verify claims, rights, and platform compliance before posting.
            </p>
          ),
        },
        {
          title: "Ownership And Commercial Use",
          body: (
            <p>
              As between you and CreatVid, you own the videos you export. Videos created while you are on a paid plan may be used commercially, including on monetized channels, in client work and in ads, and that right continues after your plan ends. Stock footage, music and gameplay clips that CreatVid places in a video are licensed for use as part of that video only; you may not extract them and use or distribute them on their own. This grant does not cover material you upload or prompt that belongs to someone else, and it does not guarantee that a platform will accept or monetize a video, since each platform applies its own policies.
            </p>
          ),
        },
        {
          title: "Connected Platforms",
          body: (
            <p>
              If you connect YouTube, Facebook, Instagram, Threads, or TikTok, you authorize CreatVid to use the granted permissions to perform actions you request, such as scheduling and publishing videos. You are also bound by the applicable <a href="https://www.youtube.com/t/terms" className="text-cv-accent underline underline-offset-2">YouTube Terms</a>, <a href="https://www.facebook.com/terms.php" className="text-cv-accent underline underline-offset-2">Facebook Terms</a>, <a href="https://help.instagram.com/581066165581870" className="text-cv-accent underline underline-offset-2">Instagram Terms</a>, <a href="https://help.instagram.com/769983657850450" className="text-cv-accent underline underline-offset-2">Threads Terms</a>, and <a href="https://www.tiktok.com/legal/terms-of-service" className="text-cv-accent underline underline-offset-2">TikTok Terms</a>. You can disconnect accounts from the dashboard or revoke access through the provider.
            </p>
          ),
        },
        {
          title: "Credits And Payments",
          body: (
            <>
              <p>
                CreatVid may use credits to estimate and limit generation usage. Paid upgrades are temporarily paused while payment processing is being connected. Future paid plans, renewals, refunds, and billing terms may be added before public launch.
              </p>
              <p>
                Credit top-ups are one-time purchases available only while you have an active subscription. Top-up credits do not expire and remain usable after your subscription ends. Plan credits are always used first. Top-ups are non-refundable. If a top-up payment is reversed or charged back, any of its credits you have not used are removed and further top-ups may be disabled for the account.
              </p>
            </>
          ),
        },
        {
          title: "Third-Party Services",
          body: (
            <p>
              CreatVid depends on third-party providers for authentication, storage, rendering, AI generation, voice generation, transcription, social APIs, and infrastructure. Their availability, terms, and policies may affect CreatVid features.
            </p>
          ),
        },
        {
          title: "Availability And Changes",
          body: (
            <p>
              CreatVid is an evolving product. Features may change, pause, fail, or be removed. We may update these terms as the product, billing model, social platform access, or compliance requirements evolve.
            </p>
          ),
        },
        {
          title: "Disclaimer",
          body: (
            <p>
              CreatVid is provided as-is and as available. To the fullest extent permitted by law, we disclaim warranties of merchantability, fitness for a particular purpose, non-infringement, and uninterrupted or error-free operation.
            </p>
          ),
        },
        {
          title: "Contact",
          body: (
            <p>
              For questions about these terms, your account or billing, email <a href="mailto:support@creatvid.com">support@creatvid.com</a>.
            </p>
          ),
        },
      ]}
    />
  );
}
