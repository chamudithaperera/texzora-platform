import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { restaurantHost, restaurantSlug } from "@/lib/hostname";

export default async function RestaurantLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const host = restaurantHost((await headers()).get("host") || "", process.env.POS_DOMAIN || "restaurantpos.texzora.cloud");
  if (!host || !restaurantSlug(slug)) notFound();
  // Only public context is read here. Authentication and access are still checked by each API.
  const status = await new Promise<number>(resolve => {
    const url = new URL(`/api/v1/pos/${encodeURIComponent(slug)}/context`, process.env.API_INTERNAL_URL || "http://127.0.0.1:8080");
    const call = (url.protocol === "https:" ? httpsRequest : httpRequest)(url, { headers: { Host: host } }, res => { res.resume(); resolve(res.statusCode || 503); });
    call.setTimeout(10000, () => call.destroy(new Error("Timeout")));
    call.on("error", () => resolve(503)); call.end();
  });
  if (status === 404 || status === 400) notFound();
  return children;
}
