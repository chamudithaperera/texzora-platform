import Link from "next/link";
import type { Metadata } from "next";
import { Brand } from "@/components/brand";
export const metadata: Metadata = {
  title: "Draft Website Terms",
  robots: { index: false, follow: false },
  alternates: { canonical: "/terms" },
};
export default function Terms() {
  return (
    <main id="main-content" className="legal-page container">
      <Brand />
      <span className="eyebrow">DRAFT · NOT A FINAL LEGAL AGREEMENT</span>
      <h1>Website terms</h1>
      <p>
        This is a clearly labelled placeholder for future website terms. It is
        not a final service agreement.
      </p>
      <h2>Product information</h2>
      <p>
        The website introduces TexZora’s product vision. Restaurant POS is in
        development; other solutions are planned. Capabilities, availability,
        packages and timelines require direct confirmation with the team.
      </p>
      <h2>Concept previews</h2>
      <p>
        All dashboard values, restaurant names, orders and account identities
        are illustrative demo data. Interactive previews do not create accounts,
        process payments or place real orders.
      </p>
      <h2>Before launch</h2>
      <p>
        The business must finalize its legal entity details, applicable
        jurisdiction, acceptable use, intellectual property terms, liability
        provisions and contact route. Product subscriptions will need their own
        reviewed terms.
      </p>
      <Link className="button" href="/">
        Back to TexZora ↗
      </Link>
    </main>
  );
}
