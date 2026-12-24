// node --experimental-transform-types --test packages/auth-kit/test/accounts.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { AccountDirectory } from "../src/accounts.ts";

const admin = "00000000-0000-4000-8000-000000000001";
const member = "00000000-0000-4000-8000-000000000002";
function setup(t, respond) {
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.endsWith("/token")) return Response.json({ access_token: "test", expires_in: 60 });
    return respond(url, init);
  });
  return new AccountDirectory((message, status) => Object.assign(new Error(message), { status }), {
    ACCOUNT_ADMIN_SUBS: admin, OIDC_ISSUER: "https://example.invalid/realms/test",
    DIRECTORY_CLIENT_ID: "directory", DIRECTORY_CLIENT_SECRET: "test",
  });
}

test("租户授权不自动获得全局目录和写权限", async (t) => {
  const directory = setup(t, () => assert.fail());
  assert.deepEqual((await directory.list(member, true)).users, []);
  assert.equal((await directory.list(admin, false)).canManage, false);
  await assert.rejects(directory.create(member, {}, assert.fail), { status: 403 });
  await assert.rejects(directory.setEnabled(member, admin, false), { status: 403 });
  assert.equal(fetch.mock.callCount(), 0);
});

test("初始密码只交给 Keycloak，成员绑定创建结果的 ID", async (t) => {
  const directory = setup(t, (url, init) => {
    assert.equal(init.method, "POST");
    assert.equal(JSON.parse(init.body).credentials[0].temporary, true);
    return new Response(null, { status: 201, headers: { location: `${url}/${member}` } });
  });
  const saved = await directory.create(admin, { username: "example", password: "temporary-test" }, async (user) => user);
  assert.equal(saved.sub, member);
  assert.equal("password" in saved, false);
  await assert.rejects(directory.create(admin, { username: "example", password: "temporary-test" }, async () => {
    throw new Error();
  }), /账号已创建/);
});

test("拒绝停用本人，停用普通账号后请求注销", async (t) => {
  const writes = [];
  const directory = setup(t, (url, init) => {
    if (init.method === "GET") return Response.json({ id: url.split("/").pop(), username: "user" });
    writes.push([init.method, url.split("/").pop(), init.body]);
    return new Response(null, { status: 204 });
  });
  await assert.rejects(directory.setEnabled(admin, admin, false), { status: 403 });
  await directory.setEnabled(admin, member, false);
  assert.deepEqual(writes, [["PUT", member, '{"enabled":false}'], ["POST", "logout", undefined]]);
});

test("只登记精确匹配的已启用账号", async (t) => {
  const directory = setup(t, () => Response.json([{ id: member, username: "example", enabled: true }]));
  await assert.rejects(directory.register({ username: "exam" }, assert.fail), { status: 404 });
  assert.equal(await directory.register({ username: "example" }, async (user) => user.sub), member);
});
