import { NextRequest, NextResponse } from "next/server";
import { submitContact } from "@/lib/contact-service";
import { allowContact } from "@/lib/rate-limit";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  // Check the server-configured public origin in hosted environments; permit local preview origins.
  const expected = process.env.CONTACT_ALLOWED_ORIGIN || request.nextUrl.origin;
  if (origin && origin !== expected)
    return NextResponse.json(
      { error: "This request origin is not allowed." },
      { status: 403 },
    );
  if (!request.headers.get("content-type")?.includes("application/json"))
    return NextResponse.json(
      { error: "Please send a JSON request." },
      { status: 415 },
    );
  if (Number(request.headers.get("content-length") || 0) > 16000)
    return NextResponse.json(
      { error: "Request is too large." },
      { status: 413 },
    );
  try {
    // Trust forwarding headers only when the deployment proxy owns/overwrites them.
    const ip =
      process.env.TRUST_PROXY === "true"
        ? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
          "unknown"
        : "local";
    if (!(await allowContact(ip)))
      return NextResponse.json(
        { error: "Too many requests. Please try again in 15 minutes." },
        { status: 429, headers: { "Retry-After": "900" } },
      );
  } catch {
    return NextResponse.json(
      {
        error:
          "Our contact service is temporarily unavailable. Please try again later.",
      },
      { status: 503 },
    );
  }
  let raw: string;
  try {
    // Bound streamed bodies too, including requests without Content-Length.
    const reader = request.body?.getReader();
    if (!reader)
      return NextResponse.json(
        { error: "Please provide your details." },
        { status: 400 },
      );
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > 16000) {
        await reader.cancel();
        return NextResponse.json(
          { error: "Request is too large." },
          { status: 413 },
        );
      }
      chunks.push(chunk.value);
    }
    raw = Buffer.concat(chunks).toString("utf8");
  } catch {
    return NextResponse.json(
      { error: "We couldn’t read this request." },
      { status: 400 },
    );
  }
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { error: "Invalid request data." },
      { status: 400 },
    );
  }
  const result = await submitContact(input, process.env);
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { "Cache-Control": "no-store" },
  });
}
