import type { NextRequest } from "next/server";

// Only this API namespace is exposed. Never forward caller-provided forwarding headers.
async function proxy(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const host = req.headers.get("host") || "";
  const domain = process.env.POS_DOMAIN || "restaurantpos.texzora.cloud";
  const escaped = domain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!new RegExp(`^[a-z][a-z0-9-]{2,39}\\.${escaped}(:[0-9]+)?$`, "i").test(host)) {
    return Response.json({ message: "Use a registered restaurant hostname." }, { status: 400 });
  }
  if (req.method !== "GET" && req.headers.get("origin") !== new URL(req.url).protocol + "//" + host) {
    return Response.json({ message: "Invalid request origin." }, { status: 403 });
  }
  const headers = new Headers({ Host: host.replace(/:[0-9]+$/, "") });
  const cookie = req.cookies.get("TEXZORA_POS_SESSION");
  if (cookie) headers.set("cookie", `TEXZORA_SESSION=${cookie.value}`);
  for (const key of ["content-type", "x-csrf-token"]) {
    const value = req.headers.get(key);
    if (value) headers.set(key, value);
  }
  try {
    const upstream = await fetch(`${process.env.API_INTERNAL_URL || "http://127.0.0.1:8080"}/api/v1/pos/${path.map(encodeURIComponent).join("/")}`, {
      method: req.method, headers, cache: "no-store", redirect: "manual",
      body: req.method === "GET" ? undefined : await req.text(),
      signal: AbortSignal.timeout(15000),
    });
    const response = new Response(await upstream.text(), { status: upstream.status, headers: {
      "Content-Type": upstream.headers.get("content-type") || "application/json",
      "Cache-Control": "no-store",
    } });
    for (const value of upstream.headers.getSetCookie()) {
      if (value.startsWith("TEXZORA_SESSION=")) response.headers.append("set-cookie", value.replace(/^TEXZORA_SESSION=/, "TEXZORA_POS_SESSION="));
    }
    return response;
  } catch {
    return Response.json({ message: "Restaurant service is unavailable. Please retry." }, { status: 503 });
  }
}
export const GET = proxy;
export const POST = proxy;
