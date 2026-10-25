import assert from "node:assert/strict";
import { test } from "node:test";
import { contactSchema } from "./contact";
import { submitContact } from "./contact-service";
const input = {
  name: "Alex Example",
  email: "alex@example.com",
  company: "Example Café",
  phone: "",
  product: "Restaurant POS",
  message: "I would like to understand the restaurant product roadmap.",
  website: "",
};
const env = {
  RESEND_API_KEY: "test-key",
  CONTACT_FROM_EMAIL: "demo@example.com",
  CONTACT_TO_EMAIL: "team@example.com",
};
test("validates and trims user input; rejects invalid email, phone and product", () => {
  assert.equal(
    contactSchema.parse({ ...input, name: "  Alex Example  " }).name,
    "Alex Example",
  );
  for (const change of [
    { email: "invalid" },
    { phone: "not a number" },
    { product: "Unknown" },
    { message: "short" },
  ])
    assert.equal(
      contactSchema.safeParse({ ...input, ...change }).success,
      false,
    );
});
test("accepts an omitted optional phone and trims email", () => {
  const parsed = contactSchema.parse({
    ...input,
    phone: undefined,
    email: " alex@example.com ",
  });
  assert.equal(parsed.phone, "");
  assert.equal(parsed.email, "alex@example.com");
});

test("missing integration never sends or returns success", async () => {
  let called = false;
  const result = await submitContact(input, {}, async () => {
    called = true;
    throw new Error("unexpected call");
  });
  assert.equal(result.status, 503);
  assert.equal(called, false);
});
test("rejects spam and malformed input before delivery", async () => {
  let called = false;
  const send: typeof fetch = async () => {
    called = true;
    return Response.json({ id: "fake" });
  };
  assert.equal(
    (await submitContact({ ...input, website: "spam.example" }, env, send))
      .status,
    400,
  );
  assert.equal(
    (await submitContact({ ...input, email: "bad" }, env, send)).status,
    400,
  );
  assert.equal(called, false);
});
test("only confirms success when provider accepts and returns an email ID", async () => {
  const result = await submitContact(input, env, async (url, options) => {
    assert.equal(url, "https://api.resend.com/emails");
    const payload = JSON.parse(String(options?.body));
    assert.equal(payload.reply_to, input.email);
    assert.deepEqual(payload.to, [env.CONTACT_TO_EMAIL]);
    assert.match(payload.text, /Example Café/);
    return Response.json({ id: "email_test_123" });
  });
  assert.equal(result.status, 200);
  assert.match(result.body.message || "", /accepted by our email service/);
});
test("provider errors, malformed replies, missing IDs and network failures never report success", async () => {
  const senders: (typeof fetch)[] = [
    async () => Response.json({ error: "provider failed" }, { status: 403 }),
    async () => Response.json({}),
    async () => new Response("invalid json"),
    async () => {
      throw new Error("network failure");
    },
  ];
  for (const send of senders)
    assert.equal((await submitContact(input, env, send)).status, 502);
});
