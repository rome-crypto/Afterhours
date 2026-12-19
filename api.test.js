import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { initial, summary } from "./model.js";
test("immutable snapshots, validation and missing IDs", async (t) => {
  const child = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: "0", DB_FILE: ":memory:" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => child.kill());
  const [line] = await once(child.stdout, "data");
  const url =
    "http://127.0.0.1:" +
    String(line).trim().split(" ").pop() +
    "/api/projects";
  const post = (value) =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(value),
    });
  assert.equal((await post({})).status, 422);
  assert.equal((await post("x".repeat(2100))).status, 413);
  const r = await post(initial);
  assert.equal(r.status, 201);
  const { id } = await r.json();
  assert.deepEqual(await (await fetch(url + "/" + id)).json(), {
    project: initial,
    summary: summary(initial),
  });
  assert.equal((await fetch(url + "/missing")).status, 404);
});
