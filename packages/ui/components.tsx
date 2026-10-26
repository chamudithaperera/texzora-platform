import Image from "next/image";
import { ArrowUpRight, Inbox } from "lucide-react";
export function TexzoraLogo({ src = "/brand/texzora-cloud-wordmark.png" }: { src?: string }) {
  return (
    <a
      className="brand"
      href="https://texzora.cloud"
      aria-label="Texzora Cloud home"
    >
      <span>
        <Image
          src={src}
          alt="Texzora.CLOUD"
          width={2172}
          height={724}
          priority
        />
      </span>
    </a>
  );
}
export function ButtonLink({
  children,
  href,
  secondary = false,
}: {
  children: React.ReactNode;
  href: string;
  secondary?: boolean;
}) {
  return (
    <a className={`button ${secondary ? "secondary" : ""}`} href={href}>
      {children}
      <ArrowUpRight size={15} />
    </a>
  );
}
export function SectionHeading({
  label,
  title,
  muted,
  children,
}: {
  label: string;
  title: string;
  muted: string;
  children?: React.ReactNode;
}) {
  return (
    <>
      <div className="section-top">
        <span className="eyebrow">{label}</span>
        <span className="meta">TEXZORA / RESTAURANT POS</span>
      </div>
      <div className="section-heading">
        <h2>
          {title}
          <br />
          <span>{muted}</span>
        </h2>
        {children && <p>{children}</p>}
      </div>
    </>
  );
}
export function StatusBadge({ children }: { children: React.ReactNode }) {
  return <span className="badge">{children}</span>;
}
export function EmptyState({
  title = "Nothing here yet.",
  description = "New records will appear here as you manage your platform.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="empty">
      <Inbox size={25} strokeWidth={1.3} />
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}
export function FormField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
