import Image from "next/image";
import Link from "next/link";

/** Display the supplied transparent wordmark, hiding its canvas padding with CSS. */
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <span className={`brand-logo ${className}`}>
      <Image
        src="/brand/texzora-cloud-wordmark.png"
        alt="TexZora Cloud"
        width={2172}
        height={724}
        sizes="(max-width: 600px) 180px, 220px"
        priority
      />
    </span>
  );
}

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      className={`brand ${light ? "brand-light" : ""}`}
      href="/"
      aria-label="TexZora Cloud home"
    >
      <BrandMark />
    </Link>
  );
}
