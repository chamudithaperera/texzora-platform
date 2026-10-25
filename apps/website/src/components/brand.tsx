import Link from "next/link";
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      width="34"
      height="34"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 27.5a7.5 7.5 0 0 1 .8-14.96A11.5 11.5 0 0 1 30 12.2a8 8 0 0 1 2 15.3"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="m12 25 8-8 8 8M20 18v15"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="33" r="2.7" fill="currentColor" />
    </svg>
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
      <span>
        TexZora<span className="brand-cloud">cloud</span>
      </span>
    </Link>
  );
}
