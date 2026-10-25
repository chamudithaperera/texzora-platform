import Link from "next/link";
import { Brand } from "@/components/brand";
export default function NotFound() {
  return (
    <main id="main-content" className="legal-page container">
      <Brand />
      <span className="eyebrow">404 / A DIFFERENT DIRECTION</span>
      <h1>
        Let’s get you
        <br />
        back on track.
      </h1>
      <p>This page isn’t here. Your next chapter might be.</p>
      <Link className="button" href="/">
        Back to TexZora ↗
      </Link>
    </main>
  );
}
