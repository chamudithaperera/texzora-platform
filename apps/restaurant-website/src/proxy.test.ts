import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

test("marketing gateway preserves restaurant paths, host and cookies without trusting forwarding headers", async () => {
  const seen: { path?: string; host?: string; forwarded?: string; cookie?: string }[] = [];
  const server = createServer((req, res) => {
    seen.push({ path: req.url, host: req.headers.host, forwarded: req.headers["x-forwarded-host"] as string | undefined, cookie: req.headers.cookie });
    res.setHeader("set-cookie", "TEXZORA_POS_cafe=opaque; Path=/cafe; HttpOnly; SameSite=Lax");
    res.setHeader("content-type", "application/json"); res.end('{"ok":true}');
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const previous = process.env.POS_INTERNAL_URL;
  process.env.POS_INTERNAL_URL = `http://127.0.0.1:${address.port}`;
  try {
    for (const path of ["/cafe/activate", "/cafe/api/v1/pos/context", "/_pos/_next/static/app.js"]) {
      const result = await proxy(new NextRequest(`https://restaurantpos.texzora.cloud${path}`, { headers: { host: "restaurantpos.texzora.cloud", "x-forwarded-host": "evil.test", cookie: "TEXZORA_POS_cafe=opaque" } }));
      assert.equal(result.status, 200); assert.deepEqual(await result.json(), { ok: true });
      assert.match(result.headers.get("set-cookie")!, /Path=\/cafe/);
      assert.deepEqual(seen.at(-1), { path, host: "restaurantpos.texzora.cloud", forwarded: undefined, cookie: "TEXZORA_POS_cafe=opaque" });
    }
    for (const path of ["/", "/api/public/plans", "/_next/static/marketing.js", "/_marketing/brand/logo.png"]) {
      const result = await proxy(new NextRequest(`https://restaurantpos.texzora.cloud${path}`));
      assert.equal(result.headers.get("x-middleware-next"), "1");
    }
    assert.equal(seen.length, 3);
  } finally {
    if (previous === undefined) delete process.env.POS_INTERNAL_URL; else process.env.POS_INTERNAL_URL = previous;
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
