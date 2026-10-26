export type Row = Record<string, string | number | boolean | null | string[]>;
export async function api<T = Row>(
  path: string,
  method = "GET",
  body?: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...extraHeaders,
  };
  if (method !== "GET" && path !== "/public/leads") {
    const token = await fetch("/api/auth/csrf", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!token.ok)
      throw new Error("The service is unavailable. Please try again.");
    headers["X-CSRF-TOKEN"] = (await token.json()).token;
  }
  const res = await fetch(`/api${path}`, {
    method,
    headers,
    credentials: "same-origin",
    cache: "no-store",
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({
    message: "The service is unavailable. Please try again.",
  }));
  if (
    res.status === 401 &&
    path.startsWith("/admin/") &&
    typeof window !== "undefined"
  ) {
    window.dispatchEvent(new Event("texzora:session-expired"));
  }
  if (!res.ok)
    throw new Error(data.message || `Request failed (${res.status}).`);
  return data;
}
