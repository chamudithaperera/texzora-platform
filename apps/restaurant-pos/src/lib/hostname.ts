/** Validate the full browser Host before forwarding it to the platform. */
export function restaurantHost(host: string, domain: string): string | null {
  const escaped = domain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!new RegExp(`^[a-z][a-z0-9-]{2,39}\\.${escaped}(:[0-9]+)?$`, "i").test(host)) return null;
  return host.replace(/:[0-9]+$/, "").toLowerCase();
}
