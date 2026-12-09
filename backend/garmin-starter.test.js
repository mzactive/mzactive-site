import assert from "node:assert/strict";
import test from "node:test";
import worker from "./worker.js";
import { GARMIN_CALLBACK_PATH, garminPendingCallback } from "./garmin-starter.js";

test.before(() => {
  globalThis.fetch = async () => { assert.fail("This synthetic test permits no outbound requests"); };
});

const url = `https://api.example.test${GARMIN_CALLBACK_PATH}`;

test("disabled callback is exposed through the Worker but never reads its query or DB", async () => {
  const env = {
    get DB() { assert.fail("Callback must not touch data"); },
    get AI() { assert.fail("Callback must not invoke AI"); },
  };
  const response = await worker.fetch(new Request(`${url}?code=synthetic-code&state=synthetic-state`), env);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.equal(response.headers.get("Referrer-Policy"), "no-referrer");
  assert.deepEqual(await response.json(), { error: "garmin_not_enabled" });
});

test("disabled callback rejects POST and does not handle unrelated paths", async () => {
  const request = new Request(url, { method: "POST", body: "synthetic" });
  const response = await worker.fetch(request, {});
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("Allow"), "GET");
  assert.equal(garminPendingCallback(request, "/health"), null);
});

test("Worker health unaffected", async () => {
  const response = await worker.fetch(new Request("https://api.example.test/health"), {});
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);
});
