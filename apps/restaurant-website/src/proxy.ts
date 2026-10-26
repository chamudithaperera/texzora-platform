import { NextRequest, NextResponse } from "next/server";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

// The marketing homepage and its assets stay here; restaurant paths form a separate Next zone.
export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (path === "/" || path.startsWith("/_next/") || path.startsWith("/_marketing/") || path === "/api" || path.startsWith("/api/") || /\.[^/]+$/.test(path) && !path.startsWith("/_pos/")) return NextResponse.next();
  // Always connect to a fixed private service, never to a destination from the request.
  try {
    const target = new URL(path + req.nextUrl.search, process.env.POS_INTERNAL_URL || "http://127.0.0.1:3003");
    const headers: Record<string, string> = {};
    for (const key of ["host", "accept", "content-type", "cookie", "origin", "x-csrf-token", "idempotency-key", "rsc", "next-router-state-tree", "next-router-prefetch", "next-url", "x-tenant-id", "x-tenant-slug", "x-restaurant-slug"]) {
      const value = req.headers.get(key); if (value) headers[key] = value;
    }
    const body = req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.from(await req.arrayBuffer());
    if (body && body.length > 16384) return NextResponse.json({ message: "Request is too large." }, { status: 413 });
    return await new Promise<Response>((resolve, reject) => {
      const call = (target.protocol === "https:" ? httpsRequest : httpRequest)(target, { method: req.method, headers }, upstream => {
        const chunks: Buffer[] = []; let size = 0;
        upstream.on("data", (chunk: Buffer) => { size += chunk.length; if (size > 16777216) upstream.destroy(new Error("Response too large")); else chunks.push(chunk); });
        upstream.on("error", reject);
        upstream.on("end", () => {
          const responseHeaders = new Headers();
          for (const [name, value] of Object.entries(upstream.headers)) {
            if (!value || ["connection", "transfer-encoding", "keep-alive", "content-length"].includes(name)) continue;
            for (const item of Array.isArray(value) ? value : [value]) responseHeaders.append(name, item);
          }
          const status = upstream.statusCode || 502;
          resolve(new Response(req.method === "HEAD" || [204, 304].includes(status) ? null : Buffer.concat(chunks), { status, headers: responseHeaders }));
        });
      });
      call.setTimeout(20000, () => call.destroy(new Error("POS timeout")));
      call.on("error", reject); call.end(body);
    });
  } catch { return NextResponse.json({ message: "Restaurant service is unavailable. Please retry." }, { status: 503 }); }
}
export const config = { matcher: "/:path*" };
