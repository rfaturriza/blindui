import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { handle } from "../src/server/api.ts";
import { store } from "../src/server/store.ts";
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
process.env.BLINDUI_DB = ":memory:";
const image = await sharp({
  create: { width: 110, height: 80, channels: 3, background: "#c8511a" },
})
  .withMetadata()
  .png()
  .toBuffer();
const other = await sharp({
  create: { width: 50, height: 80, channels: 3, background: "#15adcc" },
})
  .webp()
  .toBuffer();
function form(file = image) {
  const body = new FormData();
  body.set("question", "Which design?");
  for (let i = 0; i < 2; i++) {
    body.set("image" + i, new File([i ? other : file], "private-name.png"));
    body.set("label" + i, "private-label" + i);
    body.set("prompt" + i, "private-prompt" + i);
  }
  return body;
}
function client() {
  let cookie = "";
  return async (method, id, body, choice) => {
    const headers = { "x-blindui": "1", cookie };
    if (choice !== undefined) headers["x-choice"] = String(choice);
    const res = await handle(
      new Request("http://localhost/api/polls/" + (id ?? ""), {
        method,
        body,
        headers,
      }),
      id
    );
    if (res.headers.has("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    assert.match(res.headers.get("cache-control"), /no-store/);
    return { status: res.status, ...(await res.json()) };
  };
}
test("two voters, no pre-vote disclosure, stable reveal, concurrent retries and private deletion", async () => {
  const owner = client(),
    one = client(),
    two = client();
  const poll = await owner("POST", undefined, form());
  assert.equal(poll.status, 201);
  const { id } = poll;
  assert.match(id, /^[a-f0-9]{48}$/);
  const a = await one("GET", id),
    b = await two("GET", id);
  assert.equal(a.owner, false);
  assert.doesNotMatch(
    JSON.stringify(a),
    /private-|label|prompt|count|filename/i
  );
  for (const { image } of a.options) {
    const info = await sharp(
      Buffer.from(image.split(",")[1], "base64")
    ).metadata();
    assert.equal(info.format, "webp");
    assert.equal(info.exif, undefined);
    assert.equal(info.icc, undefined);
  }
  assert.equal((await one("DELETE", id)).status, 404);
  assert.equal((await one("POST", id, undefined, 9)).status, 400);
  const side = b.options.findIndex((o) => o.image === a.options[0].image);
  await Promise.all([
    one("POST", id, undefined, 0),
    one("POST", id, undefined, 1),
    two("POST", id, undefined, side),
  ]);
  const revealed = await one("GET", id);
  assert.equal(revealed.picked, 0);
  assert.equal(revealed.options[0].count, 2);
  assert.equal(revealed.options[1].count, 0);
  assert.match(revealed.options[0].prompt, /private-prompt/);
  const dashboard = await owner("GET", id);
  assert.equal(dashboard.owner, true);
  assert.equal(
    dashboard.options.reduce((n, x) => n + x.count, 0),
    2
  );
  assert.equal((await owner("DELETE", id)).deleted, true);
  assert.equal((await two("GET", id)).status, 404);
});
test("invalid body, missing labels, oversized and malformed images rejected", async () => {
  const send = client();
  const missing = form();
  missing.delete("label1");
  const tooWide = await sharp({
    create: { width: 4100, height: 2, channels: 3, background: "#000" },
  })
    .png()
    .toBuffer();
  for (const bad of [
    missing,
    form(tooWide),
    form(Buffer.alloc(4 * 1024 ** 2 + 1)),
    form(Buffer.from("bad file")),
  ]) {
    assert.equal((await send("POST", undefined, bad)).status, 400);
  }
});
test("expired poll cannot be read or voted on", async () => {
  const id = "1".repeat(48);
  await store({
    action: "create",
    actor: "fixture",
    id,
    poll: { expires: Date.now() - 1 },
  });
  const read = client();
  assert.equal((await read("GET", id)).status, 404);
  assert.equal((await read("POST", id, undefined, 0)).status, 404);
});
