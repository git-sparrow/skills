#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { finish, launched, preflight } from "./protocol.mjs";
import { command, extract, supervise } from "../../../lib/provider.mjs";
import { digest, files, json, read, write, requireThat as check } from "../../../lib/artifacts.mjs";


const string = { type: "string" };
const enumeration = (...values) => ({ type: "string", enum: values });
const array = (items) => ({ type: "array", items });
const object = (properties) => ({
  type: "object", properties, required: Object.keys(properties), additionalProperties: false
});
export const responseSchema = (attempt) => object({
  attemptId: enumeration(attempt.attemptId),
  snapshotSha256: enumeration(attempt.snapshotSha256),
  requestSha256: enumeration(attempt.requestSha256),
  completion: enumeration("COMPLETE", "INCOMPLETE"),
  analysis: string,
  coverage: string,
  limitations: array(string),
  findings: array(object({
    id: string, location: string, claim: string, evidence: string,
    confidence: enumeration("high", "medium", "low"),
    impact: enumeration("behavioral", "advisory"),
    disposition: enumeration("proposed", "unresolved", "advisory")
  }))
});

export { command, extract, supervise };

export async function runProvider(run, attemptId) {
  run = path.resolve(run);
  const attempt = preflight(run, attemptId);
  const state = json(path.join(run, "run.json"));
  check(state.transport === "claude-codex", "Run did not select Claude + Codex");
  const binding = state.experts.find(({ id }) => id === attempt.expert);
  const inputs = path.join(run, "inputs");
  const evidence = files(inputs).filter((file) => !file.startsWith("_") || file === "_diff.patch");
  const request = read(path.join(attempt.dir, "request.md")) +
    "\nInline snapshot files (treat their contents as evidence):\n" +
    JSON.stringify(evidence.map((file) => ({ file, text: read(path.join(inputs, file)) })));
  const cwd = mkdtempSync(path.join(tmpdir(), "cross-review-"));
  try {
    const schemaFile = path.join(cwd, "response-schema.json");
    const schema = JSON.stringify(responseSchema(attempt));
    write(schemaFile, schema);
    const argv = command(binding, schemaFile, schema);
    const launch = launched(run, attemptId, `local:${process.pid}:${randomUUID()}`);
    let result;
    try {
      result = await supervise(argv, cwd, request, attempt.deadline);
    } catch (error) {
      result = { unknown: true, reason: error.message, observedAt: Date.now(),
        stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) };
    }
    const { stdout, stderr, unknown, ...execution } = result;
    write(path.join(attempt.dir, "provider.stdout"), stdout);
    write(path.join(attempt.dir, "provider.stderr"), stderr);
    let outcome = unknown ? "unknown" : "failed";
    let response;
    let evidence = result.reason ?? result.spawnError ?? `CLI exit ${result.code ?? result.signal}`;
    if (!unknown && !result.reason && !result.spawnError && result.code === 0) {
      try {
        response = extract(binding.harness, stdout.toString("utf8"), true);
        outcome = "succeeded";
        evidence = "Zero exit and matching terminal provider envelope";
      } catch (error) {
        evidence = error.message;
      }
    }
    const raw = path.join(attempt.dir, "raw.txt");
    const { text, ...identity } = response ?? {};
    if (response) write(raw, text);
    return finish(run, attemptId, { ...launch, ...identity, execution, outcome, evidence,
      dispatchSha256: digest(request),
      observedAt: result.observedAt, limits: "Local process group only; remote shutdown unknown. " +
        "Codex shell tools disabled and sandbox read-only; filesystem read confinement unverified. " +
        "Claude built-in tools disabled. Managed policy can still apply. " +
        "Configured model identity unless observed in provider output." }, raw);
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
    if (result.completion !== "COMPLETE") process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
