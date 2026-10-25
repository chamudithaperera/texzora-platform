import { contactSchema, setupMessage } from "./contact";
type Env = {
  [key: string]: string | undefined;
  RESEND_API_KEY?: string;
  CONTACT_FROM_EMAIL?: string;
  CONTACT_TO_EMAIL?: string;
};
export function contactConfigured(env: Env) {
  return Boolean(
    env.RESEND_API_KEY && env.CONTACT_FROM_EMAIL && env.CONTACT_TO_EMAIL,
  );
}
export async function submitContact(
  input: unknown,
  env: Env,
  send: typeof fetch = fetch,
) {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success)
    return {
      status: 400,
      body: {
        error: "Please check the form fields.",
        fields: parsed.error.flatten().fieldErrors,
      },
    };
  if (parsed.data.website)
    return {
      status: 400,
      body: { error: "We could not verify this request." },
    };
  if (!contactConfigured(env))
    return { status: 503, body: { error: setupMessage } };
  const data = parsed.data;
  try {
    const response = await send("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.CONTACT_FROM_EMAIL,
        to: [env.CONTACT_TO_EMAIL],
        reply_to: data.email,
        subject: `TexZora enquiry: ${data.product}`,
        text: [
          `Name: ${data.name}`,
          `Work email: ${data.email}`,
          `Company: ${data.company}`,
          `Phone: ${data.phone || "Not provided"}`,
          `Interested product: ${data.product}`,
          "",
          data.message,
        ].join("\n"),
      }),
    });
    const result = (await response.json()) as { id?: string };
    if (!response.ok || typeof result.id !== "string" || !result.id)
      throw new Error("Email not accepted");
    return {
      status: 200,
      body: {
        message:
          "Your request has been accepted by our email service. Our team will follow up using your work email.",
      },
    };
  } catch {
    return {
      status: 502,
      body: {
        error:
          "We couldn’t confirm your request was sent. Please try again later.",
      },
    };
  }
}
