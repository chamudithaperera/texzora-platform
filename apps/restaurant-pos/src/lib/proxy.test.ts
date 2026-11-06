import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { NextRequest } from "next/server";
import { GET, POST, PUT } from "../app/[slug]/api/v1/pos/[...path]/route";

test("POS proxy preserves validated Host, isolates cookies and enforces its request boundary", async () => {
  const previous = { api: process.env.API_INTERNAL_URL, domain: process.env.POS_DOMAIN, protocol: process.env.POS_PUBLIC_PROTOCOL };
  const seen: { host?: string; cookie?: string; forwarded?: string; path?: string }[] = [];
  const server = createServer((req, res) => {
    seen.push({ host: req.headers.host, cookie: req.headers.cookie, forwarded: req.headers["x-forwarded-host"] as string | undefined, path: req.url });
    res.setHeader("content-type", "application/json");
    res.setHeader("set-cookie", "TEXZORA_SESSION=upstream-session; Path=/; HttpOnly; SameSite=Lax");
    res.end(JSON.stringify({ ok: true }));
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  process.env.API_INTERNAL_URL = `http://127.0.0.1:${address.port}`;
  process.env.POS_DOMAIN = "restaurantpos.localhost";
  process.env.POS_PUBLIC_PROTOCOL = "http";
  const host = "restaurantpos.localhost:3003";
  try {
    const req = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/context`, { headers: { host, cookie: "TEXZORA_POS_pizzapalace=restaurant-session; TEXZORA_POS_cafegreen=cafe-session; TEXZORA_POS_SESSION=old-session; TEXZORA_SESSION=admin-session", "x-forwarded-host": "evil.example" } });
    const result = await GET(req, { params: Promise.resolve({ slug: "pizzapalace", path: ["context"] }) });
    assert.equal(result.status, 200);
    assert.deepEqual(seen[0], { host: "restaurantpos.localhost", cookie: "TEXZORA_SESSION=restaurant-session", forwarded: undefined, path: "/api/v1/pos/pizzapalace/context" });
    assert.match(result.headers.get("set-cookie")!, /^TEXZORA_POS_pizzapalace=/);
    assert.match(result.headers.get("set-cookie")!, /Path=\/pizzapalace; HttpOnly; SameSite=Lax/);
    assert.equal(result.headers.get("cache-control"), "no-store");
    const invalidHost = await GET(new NextRequest("http://evil.example/pizzapalace/api/v1/pos/context", { headers: { host: "evil.example", "x-forwarded-host": host } }), { params: Promise.resolve({ slug: "pizzapalace", path: ["context"] }) });
    assert.equal(invalidHost.status, 400);
    const invalidOrigin = await POST(new NextRequest(`http://${host}/pizzapalace/api/v1/pos/auth/activate`, { method: "POST", headers: { host, origin: "https://evil.example" }, body: "{}" }), { params: Promise.resolve({ slug: "pizzapalace", path: ["auth", "activate"] }) });
    assert.equal(invalidOrigin.status, 403);
    const traversal = await GET(req, { params: Promise.resolve({ slug: "pizzapalace", path: ["..", "..", "admin"] }) });
    assert.equal(traversal.status, 404);
    assert.equal(seen.length, 1);
    const activation = await POST(new NextRequest(`http://${host}/pizzapalace/api/v1/pos/auth/activate`, { method: "POST", headers: { host, origin: `http://${host}`, "content-type": "application/json", "x-csrf-token": "test-only-csrf" }, body: JSON.stringify({ token: "test-only-token", password: "test-only-password" }) }), { params: Promise.resolve({ slug: "pizzapalace", path: ["auth", "activate"] }) });
    assert.equal(activation.status, 200);
    assert.equal(seen[1].path, "/api/v1/pos/pizzapalace/auth/activate");
    const branch="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const saleReq=new NextRequest(`http://${host}/pizzapalace/api/v1/pos/branches/${branch}/sales`,{method:"POST",headers:{host,origin:`http://${host}`,"content-type":"application/json","idempotency-key":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"},body:"{}"});
    assert.equal((await POST(saleReq,{params:Promise.resolve({slug:"pizzapalace",path:["branches",branch,"sales"]})})).status,200);
    assert.equal(seen[2].path,`/api/v1/pos/pizzapalace/branches/${branch}/sales`);
    const historyReq=new NextRequest(`http://${host}/pizzapalace/api/v1/pos/branches/${branch}/sales?page=2&tenantId=forged`,{headers:{host}});
    await GET(historyReq,{params:Promise.resolve({slug:"pizzapalace",path:["branches",branch,"sales"]})});
    assert.equal(seen[3].path,`/api/v1/pos/pizzapalace/branches/${branch}/sales?page=2`);
    const settingsReq=new NextRequest(`http://${host}/pizzapalace/api/v1/pos/settings`,{method:"PUT",headers:{host,origin:`http://${host}`,"content-type":"application/json"},body:"{}"});
    assert.equal((await PUT(settingsReq,{params:Promise.resolve({slug:"pizzapalace",path:["settings"]})})).status,200);
    assert.equal((await POST(saleReq,{params:Promise.resolve({slug:"pizzapalace",path:["branches","forged","sales"]})})).status,404);
    const dashboardReq = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/branches/${branch}/dashboard`, { headers: { host } });
    assert.equal((await GET(dashboardReq, { params: Promise.resolve({ slug: "pizzapalace", path: ["branches", branch, "dashboard"] }) })).status, 200);
    assert.equal(seen.at(-1)?.path, `/api/v1/pos/pizzapalace/branches/${branch}/dashboard`);
    assert.equal((await GET(dashboardReq, { params: Promise.resolve({ slug: "pizzapalace", path: ["branches", "forged", "dashboard"] }) })).status, 404);
    const workspaceReq = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/branches/${branch}/workspace`, { headers: { host } });
    assert.equal((await GET(workspaceReq, { params: Promise.resolve({ slug: "pizzapalace", path: ["branches", branch, "workspace"] }) })).status, 200);
    assert.equal(seen.at(-1)?.path, `/api/v1/pos/pizzapalace/branches/${branch}/workspace`);
    const workspaceWrite = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/branches/${branch}/workspace/tables`, {
      method: "PUT",
      headers: { host, origin: `http://${host}`, "content-type": "application/json" },
      body: JSON.stringify({ payload: [], version: 0 }),
    });
    assert.equal((await PUT(workspaceWrite, { params: Promise.resolve({ slug: "pizzapalace", path: ["branches", branch, "workspace", "tables"] }) })).status, 200);
    assert.equal(seen.at(-1)?.path, `/api/v1/pos/pizzapalace/branches/${branch}/workspace/tables`);
    assert.equal((await PUT(workspaceWrite, { params: Promise.resolve({ slug: "pizzapalace", path: ["branches", branch, "workspace", "forged"] }) })).status, 404);
    const customerReq = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/customers`, { headers: { host } });
    assert.equal((await GET(customerReq, { params: Promise.resolve({ slug: "pizzapalace", path: ["customers"] }) })).status, 200);
    assert.equal(seen.at(-1)?.path, "/api/v1/pos/pizzapalace/customers");
    const customerCreate = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/customers`, {
      method: "POST",
      headers: { host, origin: `http://${host}`, "content-type": "application/json" },
      body: JSON.stringify({ name: "Guest", active: true, version: 0 }),
    });
    assert.equal((await POST(customerCreate, { params: Promise.resolve({ slug: "pizzapalace", path: ["customers"] }) })).status, 200);
    assert.equal(seen.at(-1)?.path, "/api/v1/pos/pizzapalace/customers");
    const suppliersReq = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/suppliers`, { headers: { host } });
    assert.equal((await GET(suppliersReq, { params: Promise.resolve({ slug: "pizzapalace", path: ["suppliers"] }) })).status, 200);
    const purchasesReq = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/branches/${branch}/purchases`, { headers: { host } });
    assert.equal((await GET(purchasesReq, { params: Promise.resolve({ slug: "pizzapalace", path: ["branches", branch, "purchases"] }) })).status, 200);
    assert.equal(seen.at(-1)?.path, `/api/v1/pos/pizzapalace/branches/${branch}/purchases`);
    const ingredientsReq = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/branches/${branch}/ingredients`, { headers: { host } });
    assert.equal((await GET(ingredientsReq, { params: Promise.resolve({ slug: "pizzapalace", path: ["branches", branch, "ingredients"] }) })).status, 200);
    assert.equal(seen.at(-1)?.path, `/api/v1/pos/pizzapalace/branches/${branch}/ingredients`);
    const ingredient = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const adjustReq = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/branches/${branch}/ingredients/${ingredient}/adjust`, {
      method: "POST", headers: { host, origin: `http://${host}`, "content-type": "application/json" }, body: "{}",
    });
    assert.equal((await POST(adjustReq, { params: Promise.resolve({ slug: "pizzapalace", path: ["branches", branch, "ingredients", ingredient, "adjust"] }) })).status, 200);
    assert.equal((await GET(ingredientsReq, { params: Promise.resolve({ slug: "pizzapalace", path: ["branches", "forged", "ingredients"] }) })).status, 404);
    const floorPlanReq = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/branches/${branch}/floor-plan`, { headers: { host } });
    assert.equal((await GET(floorPlanReq, { params: Promise.resolve({ slug: "pizzapalace", path: ["branches", branch, "floor-plan"] }) })).status, 200);
    assert.equal(seen.at(-1)?.path, `/api/v1/pos/pizzapalace/branches/${branch}/floor-plan`);
    const floorCreate = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/branches/${branch}/floors`, {
      method: "POST", headers: { host, origin: `http://${host}`, "content-type": "application/json" }, body: "{}",
    });
    assert.equal((await POST(floorCreate, { params: Promise.resolve({ slug: "pizzapalace", path: ["branches", branch, "floors"] }) })).status, 200);
    const kitchenReq = new NextRequest(`http://${host}/pizzapalace/api/v1/pos/branches/${branch}/kitchen-tickets`, { headers: { host } });
    assert.equal((await GET(kitchenReq, { params: Promise.resolve({ slug: "pizzapalace", path: ["branches", branch, "kitchen-tickets"] }) })).status, 200);
    assert.equal(seen.at(-1)?.path, `/api/v1/pos/pizzapalace/branches/${branch}/kitchen-tickets`);
  } finally {
    for (const [key, value] of Object.entries({ API_INTERNAL_URL: previous.api, POS_DOMAIN: previous.domain, POS_PUBLIC_PROTOCOL: previous.protocol })) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
