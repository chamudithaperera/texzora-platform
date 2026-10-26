import type { NextRequest } from "next/server";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { restaurantHost, restaurantSlug, sessionCookie } from "@/lib/hostname";

export const runtime = "nodejs";

// Only this API namespace is exposed. Never forward caller-provided forwarding headers.
async function proxy(req: NextRequest, context: { params: Promise<{ slug: string; path: string[] }> }) {
  const { slug, path } = await context.params;
  const allowed = new Set(["GET context", "GET auth/csrf", "POST auth/login", "GET me", "POST auth/logout", "POST auth/activate"]);
  if (!allowed.has(`${req.method} ${path.join("/")}`)) {
    return Response.json({ message: "Endpoint not found." }, { status: 404 });
  }
  if (!restaurantSlug(slug)) return Response.json({ message: "Invalid restaurant slug." }, { status: 400 });
  for (const name of ["x-tenant-id", "x-tenant-slug", "x-restaurant-slug"]) {
    if (req.headers.has(name)) return Response.json({ message: "Conflicting routing headers." }, { status: 400 });
  }
  const host = req.headers.get("host") || "";
  const domain = process.env.POS_DOMAIN || "restaurantpos.texzora.cloud";
  const validatedHost = restaurantHost(host, domain);
  if (!validatedHost) {
    return Response.json({ message: "Use the restaurant POS product hostname." }, { status: 400 });
  }
  const protocol = process.env.POS_PUBLIC_PROTOCOL || (process.env.NODE_ENV === "production" ? "https" : "http");
  if (req.method !== "GET" && req.headers.get("origin") !== `${protocol}://${host}`) {
    return Response.json({ message: "Invalid request origin." }, { status: 403 });
  }
  const headers = new Headers({ Host: validatedHost });
  const cookie = req.cookies.get(sessionCookie(slug));
  if (cookie) headers.set("cookie", `TEXZORA_SESSION=${cookie.value}`);
  for (const key of ["content-type", "x-csrf-token"]) {
    const value = req.headers.get(key);
    if (value) headers.set(key, value);
  }
  try {
    const url = new URL(`/api/v1/pos/${encodeURIComponent(slug)}/${path.map(encodeURIComponent).join("/")}`, process.env.API_INTERNAL_URL || "http://127.0.0.1:8080");
    if (!["http:", "https:"].includes(url.protocol)) throw new Error("Invalid API protocol");
    const body = req.method === "GET" ? undefined : await req.text();
    if (body && Buffer.byteLength(body) > 16384) return Response.json({ message: "Request is too large." }, { status: 413 });
    // Node fetch may replace a custom Host with the upstream authority. The HTTP
    // transport explicitly preserves the validated restaurant Host, never a forwarding header.
    const upstream = await new Promise<{ status: number; body: string; type: string; cookies: string[] }>((resolve, reject) => {
      const send = url.protocol === "https:" ? httpsRequest : httpRequest;
      const call = send(url, { method: req.method, headers: Object.fromEntries(headers) }, res => {
        const chunks: Buffer[] = [];
        let length = 0;
        res.on("data", (chunk: Buffer) => {
          length += chunk.length;
          if (length > 1048576) { res.destroy(new Error("Response too large")); return; }
          chunks.push(chunk);
        });
        res.on("end", () => resolve({ status: res.statusCode || 502, body: Buffer.concat(chunks).toString(), type: res.headers["content-type"] || "application/json", cookies: res.headers["set-cookie"] || [] }));
        res.on("error", reject);
      });
      call.setTimeout(15000, () => call.destroy(new Error("API timeout")));
      call.on("error", reject);
      call.end(body);
    });
    const response = new Response(upstream.body, { status: upstream.status, headers: {
      "Content-Type": upstream.type,
      "Cache-Control": "no-store",
    } });
    for (const value of upstream.cookies) {
      if (value.startsWith("TEXZORA_SESSION=")) response.headers.append("set-cookie", value.replace(/^TEXZORA_SESSION=/, `${sessionCookie(slug)}=`).replace(/;\s*Path=[^;]*/i, `; Path=/${slug}`));
    }
    return response;
  } catch {
    return Response.json({ message: "Restaurant service is unavailable. Please retry." }, { status: 503 });
  }
}
export const GET = proxy;
export const POST = proxy;
