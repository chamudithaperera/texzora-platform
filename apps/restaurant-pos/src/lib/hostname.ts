/** Only the configured product host is accepted. Caller forwarding headers are not trusted. */
export function restaurantHost(host: string, domain: string): string | null {
  const escaped = domain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!new RegExp(`^${escaped}(:[0-9]+)?$`, "i").test(host)) return null;
  return host.replace(/:[0-9]+$/, "").toLowerCase();
}
export function restaurantSlug(slug: string): boolean {
  return /^[a-z][a-z0-9-]{2,39}$/.test(slug) && !slug.endsWith("-") && !slug.includes("--");
}
export function sessionCookie(slug: string): string { return `TEXZORA_POS_${slug}`; }
