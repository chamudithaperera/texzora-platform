import { createHash } from "node:crypto";
const buckets = new Map<string, { count: number; reset: number }>();
const WINDOW_MS = 15 * 60 * 1000;
// Best-effort protection for one Node process. Configure Redis for shared serverless limits.
export async function allowContact(ip: string) {
  const key = `texzora:contact:${createHash("sha256").update(ip).digest("hex")}`;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (redisUrl && redisToken) {
    const response = await fetch(`${redisUrl.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, 900, "NX"],
      ]),
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Rate limiter unavailable");
    const results = (await response.json()) as {
      result?: number;
      error?: string;
    }[];
    if (
      results.length !== 2 ||
      results.some((r) => r.error) ||
      typeof results[0].result !== "number"
    )
      throw new Error("Rate limiter unavailable");
    return results[0].result <= 5;
  }
  const now = Date.now();
  for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  const current = buckets.get(key);
  if (!current) {
    if (buckets.size >= 10000) return false;
    buckets.set(key, { count: 1, reset: now + WINDOW_MS });
    return true;
  }
  current.count++;
  return current.count <= 5;
}
