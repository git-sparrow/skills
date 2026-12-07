import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { init, prepare } from "./protocol.mjs";
import { responseSchema } from "./provider.mjs";
import { command } from "../../../lib/provider.mjs";

const runner = fileURLToPath(new URL("./provider.mjs", import.meta.url));
const supported = ["darwin", "linux"].includes(process.platform);
const json = (file) => JSON.parse(readFileSync(file, "utf8"));

// A stand-in for both CLIs: answers with the identity fields from the request.
const fakeCli = `
const provider = process.argv[2];
let request = "";
for await (const chunk of process.stdin) request += chunk;
const field = (key) => { const m = request.match(new RegExp('"' + key + '": ("[^"]+"|null)')); return JSON.parse(m[1]); };
const behavior = process.env.FAKE_BEHAVIOR;
if (behavior === "hang") setInterval(() => {}, 1000);
else {
  const reply = { attemptId: field("attemptId"), snapshotSha256: field("snapshotSha256"),
    requestSha256: field("requestSha256"), candidateSha256: field("candidateSha256"),
    status: behavior === "bad-status" ? "MAYBE" : "PROPOSED",
    analysis: request.includes("brief text") ? "Saw the inline brief." : "No brief.", concerns: [] };
  const text = JSON.stringify(reply);
  if (provider === "claude") {
    console.log(JSON.stringify({ type: "result", subtype: "success", is_error: false,
      session_id: "fake-claude", result: "", structured_output: reply }));
  } else {
    for (const event of [{ type: "thread.started", thread_id: "fake-codex" }, { type: "turn.started" },
      { type: "item.completed", item: { type: "agent_message", text } }, { type: "turn.completed" }]) {
      console.log(JSON.stringify(event));
    }
  }
}
`;

function fixture(t, callMinutes = 1) {
  const root = mkdtempSync(path.join(tmpdir(), "cross-design-provider-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const source = path.join(root, "source");
  const bin = path.join(root, "bin");
  mkdirSync(source);
  mkdirSync(bin);
  writeFileSync(path.join(source, "brief.md"), "brief text\n");
  writeFileSync(path.join(bin, "fake.mjs"), fakeCli);
  for (const name of ["claude", "codex"]) {
    writeFileSync(path.join(bin, name),
      `#!/bin/sh\nexec "${process.execPath}" "${path.join(bin, "fake.mjs")}" ${name} "$@"\n`, { mode: 0o700 });
  }
  const run = path.join(root, "run");
  init(run, { source, callMinutes, experts: [
    { id: "a", provider: "openai", harness: "codex", model: "fake-codex", effort: "max" },
    { id: "b", provider: "anthropic", harness: "claude-code", model: "fake-claude" },
  ] });
  const go = (attemptId, behavior = "ok") => spawnSync(process.execPath, [runner, run, attemptId], {
    encoding: "utf8", env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}`,
      FAKE_BEHAVIOR: behavior },
  });
  return { run, go };
}

test("schema pins the attempt identity and the phase's statuses", () => {
  const attempt = { attemptId: "a-1", snapshotSha256: "s", requestSha256: "r", phase: "proposal",
    candidateSha256: null };
  const schema = responseSchema(attempt);
  assert.deepEqual(schema.properties.candidateSha256, { type: "null" });
  assert.deepEqual(schema.properties.status.enum, ["PROPOSED", "BLOCKED"]);
  const challenge = responseSchema({ ...attempt, phase: "challenge-1", candidateSha256: "c" });
  assert.deepEqual(challenge.properties.candidateSha256.enum, ["c"]);
  assert.deepEqual(challenge.properties.status.enum, ["SUPPORT", "REVISE", "BLOCKED"]);
});

test("Codex effort is passed through, and only Codex takes one", () => {
  const argv = command({ provider: "openai", harness: "codex", model: "m", effort: "max" });
  assert.equal(argv[argv.indexOf('model_reasoning_effort="max"') - 1], "-c");
  assert.throws(() => command({ provider: "anthropic", harness: "claude-code", model: "m", effort: "max" }),
    /Codex only/);
});

test("both CLIs answer a proposal that the protocol records", { skip: !supported }, (t) => {
  const { run, go } = fixture(t);
  for (const expert of ["a", "b"]) {
    const attempt = prepare(run, expert, "proposal");
    const out = go(attempt.attemptId);
    assert.equal(out.status, 0, out.stderr);
    assert.equal(JSON.parse(out.stdout).status, "PROPOSED");
    assert.equal(json(path.join(attempt.dir, "result.json")).analysis, "Saw the inline brief.");
    assert.equal(json(path.join(attempt.dir, "transport.json")).outcome, "succeeded");
    assert.equal(go(attempt.attemptId).status, 1, "a second run of the same attempt must fail");
  }
});

test("an invalid response is rejected and not retryable", { skip: !supported }, (t) => {
  const { run, go } = fixture(t);
  const attempt = prepare(run, "a", "proposal");
  assert.equal(go(attempt.attemptId, "bad-status").status, 1);
  assert.equal(json(path.join(attempt.dir, "transport.json")).outcome, "rejected");
  assert.equal(json(path.join(attempt.dir, "failure.json")).retryable, false);
  assert.ok(!existsSync(path.join(attempt.dir, "result.json")));
});

test("a CLI past the deadline is killed and the attempt may be retried", { skip: !supported }, (t) => {
  const { run, go } = fixture(t, 0.02);
  const attempt = prepare(run, "b", "proposal");
  assert.equal(go(attempt.attemptId, "hang").status, 1);
  const receipt = json(path.join(attempt.dir, "transport.json"));
  assert.equal(receipt.outcome, "failed");
  assert.equal(receipt.execution.reason, "Execution deadline expired");
  assert.equal(json(path.join(attempt.dir, "failure.json")).retryable, true);
});
