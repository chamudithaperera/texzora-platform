import Link from "next/link";
import type { Metadata } from "next";
import { Brand } from "@/components/brand";
export const metadata: Metadata = {
  title: "Draft Privacy Notice",
  robots: { index: false, follow: false },
  alternates: { canonical: "/privacy" },
};
export default function Privacy() {
  return (
    <main id="main-content" className="legal-page container">
      <Brand />
      <span className="eyebrow">DRAFT · NOT A FINAL LEGAL NOTICE</span>
      <h1>Privacy notice</h1>
      <p>
        This draft describes the current contact form implementation. The
        business must review and publish a final notice before collecting real
        enquiries.
      </p>
      <h2>What the form asks for</h2>
      <p>
        Name, work email, company, optional phone number, interested product and
        message. These details are intended only to respond to your enquiry. No
        marketing opt-in is included.
      </p>
      <h2>Where information goes</h2>
      <p>
        When configured, the server sends the enquiry through Resend to the
        company’s configured inbox. An accepted email is confirmed by the
        service before the page reports success. Email acceptance does not
        guarantee inbox delivery. When unconfigured, the form does not send or
        store the enquiry.
      </p>
      <h2>Abuse prevention</h2>
      <p>
        The server uses a hidden spam field and short-lived request counts. If
        trusted proxy support is enabled, a hashed IP address is used for rate
        limiting. Optional Redis storage expires counters after 15 minutes. No
        analytics or advertising cookies are configured by this website.
      </p>
      <h2>Items to finalize</h2>
      <p>
        The legal entity and privacy contact, lawful basis, retention periods,
        data rights, processor agreements and any international transfers must
        be confirmed before launch.
      </p>
      <Link className="button" href="/">
        Back to TexZora ↗
      </Link>
    </main>
  );
}
