export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api(
  slug: string,
  path: string,
  body?: object,
  method?: "POST" | "PUT",
  key?: string,
) {
  let token: string | undefined;
  if (body) {
    const csrf = await fetch(
      `/${encodeURIComponent(slug)}/api/v1/pos/auth/csrf`,
      { cache: "no-store" },
    );
    const data = await csrf.json().catch(() => ({}));
    if (!csrf.ok)
      throw new ApiError(
        data.message || "Unable to establish a secure session.",
        csrf.status,
      );
    token = data.token;
  }
  const res = await fetch(`/${encodeURIComponent(slug)}/api/v1/pos/${path}`, {
    method: body ? method || "POST" : "GET",
    cache: "no-store",
    headers: body
      ? {
          "Content-Type": "application/json",
          "X-CSRF-TOKEN": token!,
          ...(key ? { "Idempotency-Key": key } : {}),
        }
      : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new ApiError(
      data.message || "Access could not be verified. Please sign in again.",
      res.status,
    );
  return data;
}
