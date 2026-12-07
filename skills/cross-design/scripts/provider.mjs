#!/usr/bin/env node
// Runs one prepared attempt through the Claude Code or Codex CLI under the shared
// process-group supervisor, writes the transport receipt, then records or fails the attempt.
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fail, record } from "./protocol.mjs";
import { checkProviderBinding, command, extract, supervise } from "../../../lib/provider.mjs";
import { digest, files, json, read, write, writeJson, requireThat as check } from "../../../lib/artifacts.mjs";

const string = { type: "string" };
const fixed = (value) => (value === null ? { type: "null" } : { type: "string", enum: [value] });

export const responseSchema = (attempt) => ({
  type: "object",
  additionalProperties: false,
  required: ["attemptId", "snapshotSha256", "requestSha256", "candidateSha256", "status",
    "analysis", "concerns"],
  properties: {
    attemptId: fixed(attempt.attemptId),
    snapshotSha256: fixed(attempt.snapshotSha256),
    requestSha256: fixed(attempt.requestSha256),
    candidateSha256: fixed(attempt.candidateSha256),
    status: { type: "string", enum: attempt.phase === "proposal" ?
      ["PROPOSED", "BLOCKED"] : ["SUPPORT", "REVISE", "BLOCKED"] },
    analysis: string,
    concerns: { type: "array", items: string },
  },
});

function findAttempt(run, attemptId) {
  const name = readdirSync(path.join(run, "attempts")).find((item) => item === attemptId);
  check(name, "Unknown attempt");
  const dir = path.join(run, "attempts", name);
  return { ...json(path.join(dir, "attempt.json")), dir };
}

export async function runProvider(run, attemptId) {
  run = path.resolve(run);
  const state = json(path.join(run, "run.json"));
  const attempt = findAttempt(run, attemptId);
  const binding = state.experts.find(({ id }) => id === attempt.expert);
  checkProviderBinding(binding);
  for (const name of ["result.json", "failure.json", "transport.json"]) {
    check(!existsSync(path.join(attempt.dir, name)), `Attempt already has ${name}`);
  }
  check(Date.now() < attempt.deadline, "Dispatch deadline expired");
  // Claims the attempt: a second runner for the same attempt fails here.
  writeJson(path.join(attempt.dir, "launch.json"),
    { handle: `local:${process.pid}:${randomUUID()}`, binding, claimedAt: Date.now() });

  // The CLIs run without file or shell tools, so the snapshot travels inline.
  const inputs = path.join(run, "inputs");
  const evidence = files(inputs).filter((file) => !file.startsWith("_"));
  const request = read(path.join(attempt.dir, "request.md")) +
    "\nInline snapshot files (the evidence snapshot above, verbatim):\n" +
    JSON.stringify(evidence.map((file) => ({ file, text: read(path.join(inputs, file)) })));
  const cwd = mkdtempSync(path.join(tmpdir(), "cross-design-"));
  try {
    const schemaFile = path.join(cwd, "response-schema.json");
    const schema = JSON.stringify(responseSchema(attempt));
    write(schemaFile, schema);
    let result;
    try {
      result = await supervise(command(binding, schemaFile, schema), cwd, request, attempt.deadline);
    } catch (error) {
      result = { unknown: true, reason: error.message, observedAt: Date.now(),
        stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) };
    }
    const { stdout, stderr, unknown, ...execution } = result;
    write(path.join(attempt.dir, "provider.stdout"), stdout);
    write(path.join(attempt.dir, "provider.stderr"), stderr);

    let outcome = unknown ? "unknown" : "failed";
    let evidenceText = result.reason ?? result.spawnError ?? `CLI exit ${result.code ?? result.signal}`;
    let identity = {};
    let recorded;
    if (!unknown && !result.reason && !result.spawnError && result.code === 0) {
      try {
        const { text, ...rest } = extract(binding.harness, stdout.toString("utf8"), true);
        identity = rest;
        const raw = path.join(attempt.dir, "raw.txt");
        write(raw, text);
        recorded = record(run, attemptId, raw);
        outcome = "succeeded";
        evidenceText = "Zero exit, complete provider envelope, response recorded";
      } catch (error) {
        outcome = "rejected";
        evidenceText = error.message;
      }
    }
    const receipt = { binding, ...identity, execution, outcome, evidence: evidenceText,
      dispatchSha256: digest(request),
      limits: "Local process group only; remote shutdown unknown. Codex shell tools disabled " +
        "and sandbox read-only; Claude built-in tools disabled. Managed policy can still apply. " +
        "Configured model identity unless the provider reported one." };
    writeJson(path.join(attempt.dir, "transport.json"), receipt);
    if (outcome !== "succeeded") {
      // A clean CLI failure may be retried once; unknown termination or a bad response may not.
      fail(run, attemptId, `${outcome}: ${evidenceText}`, outcome === "failed");
    }
    return { attemptId, outcome, evidence: evidenceText, status: recorded?.status };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

if (process.argv[1] && existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    check(process.argv.length === 4, "Usage: provider.mjs RUN ATTEMPT_ID");
    const result = await runProvider(...process.argv.slice(2));
    console.log(JSON.stringify(result));
    if (result.outcome !== "succeeded") process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
