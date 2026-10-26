export async function api(slug: string, path: string, body?: object) {
  let token: string | undefined;
  if (body) {
    const csrf = await fetch(`/${encodeURIComponent(slug)}/api/v1/pos/auth/csrf`, { cache: "no-store" });
    if (!csrf.ok) throw new Error("Unable to establish a secure session.");
    token = (await csrf.json()).token;
  }
  const res = await fetch(`/${encodeURIComponent(slug)}/api/v1/pos/${path}`, {
    method: body ? "POST" : "GET", cache: "no-store",
    headers: body ? { "Content-Type": "application/json", "X-CSRF-TOKEN": token! } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Access could not be verified. Please sign in again.");
  return data;
}
