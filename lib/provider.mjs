import { spawn } from "node:child_process";
import { requireThat as check } from "./artifacts.mjs";

// Claude Code and Codex as experts: binding check, CLI command, result extraction and a
// process-group supervisor. cross-review and cross-design both run their calls through this.

const graceMs = 500;
const maxOutput = 8 * 1024 * 1024;
const providerHarnesses = new Map([["anthropic", "claude-code"], ["openai", "codex"]]);
const efforts = ["low", "medium", "high", "xhigh", "max"];

export function checkProviderBinding(binding) {
  check(providerHarnesses.has(binding.provider) &&
    providerHarnesses.get(binding.provider) === binding.harness, "Invalid Claude/Codex binding");
  check(typeof binding.model === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(binding.model),
    "Set an explicit provider model ID");
  check(binding.effort === undefined || (binding.harness === "codex" && efforts.includes(binding.effort)),
    `Reasoning effort applies to Codex only: ${efforts.join(", ")}`);
}

export function command(binding, schemaFile, schema) {
  checkProviderBinding(binding);
  const { harness, model } = binding;
  if (harness === "claude-code") {
    return ["claude", "--print", "--model", model, "--safe-mode", "--strict-mcp-config",
      "--tools", "", "--permission-mode", "dontAsk", "--no-session-persistence",
      "--output-format", "json", ...(schemaFile ? ["--json-schema", schema] : [])];
  }
  return ["codex", "exec", "--model", model, "--sandbox", "read-only", "--ephemeral",
    "--ignore-user-config", "--ignore-rules", "--skip-git-repo-check", "--json",
    "-c", 'approval_policy="never"', "-c", 'model_provider="openai"',
    "-c", "web_search=\"disabled\"", "--disable", "hooks", "--disable", "shell_tool", "--disable", "unified_exec",
    "--disable", "multi_agent", "--disable", "multi_agent_v2",
    ...(binding.effort ? ["-c", `model_reasoning_effort="${binding.effort}"`] : []),
    ...(schemaFile ? ["--output-schema", schemaFile] : []), "-"];
}

export function extract(harness, stdout, structured = false) {
  if (harness === "claude-code") {
    const result = JSON.parse(stdout);
    check(result?.type === "result" && result.subtype === "success" &&
      result.is_error === false &&
      typeof result.session_id === "string" && result.session_id, "Missing successful Claude result");
    if (structured) {
      check(result.structured_output && typeof result.structured_output === "object" &&
        !Array.isArray(result.structured_output), "Missing Claude structured output");
    } else {
      check(typeof result.result === "string", "Missing Claude result text");
    }
    const models = Object.keys(result.modelUsage ?? {});
    return { text: structured ? JSON.stringify(result.structured_output) : result.result, session: result.session_id,
      resolvedModel: models.length === 1 ? models[0] : undefined, costUsd: result.total_cost_usd };
  }
  const events = stdout.trim().split("\n").map((line) => JSON.parse(line));
  const messages = events.filter((event) =>
    event.type === "item.completed" && event.item?.type === "agent_message");
  check(events[0]?.type === "thread.started" && typeof events[0].thread_id === "string" &&
    events[0].thread_id && events.filter((event) => event.type === "thread.started").length === 1 &&
    events.filter((event) => event.type === "turn.started").length === 1 &&
    events.filter((event) => event.type === "turn.completed").length === 1 &&
    events.at(-1)?.type === "turn.completed" &&
    !events.some((event) => ["error", "turn.failed"].includes(event.type)) &&
    typeof messages.at(-1)?.item.text === "string", "Missing successful Codex turn");
  return { text: messages.at(-1).item.text, session: events[0].thread_id,
    usage: events.at(-1).usage };
}

function signalGroup(pid, signal) {
  if (!pid) return false;
  try {
    process.kill(-pid, signal);
    return true;
  } catch (error) {
    if (error.code === "ESRCH") return false;
    throw error;
  }
}

export async function supervise(argv, cwd, request, deadline) {
  check(process.platform === "darwin" || process.platform === "linux", "Requires macOS or Linux");
  check(Date.now() < deadline, "Dispatch deadline expired");
  const child = spawn(argv[0], argv.slice(1), { cwd, detached: true, stdio: "pipe" });
  const dispatchedAt = Date.now();
  const output = { stdout: [], stderr: [] };
  let bytes = 0;
  let reason;
  let escalation;
  let abandon;
  let finishCleanup;
  const cleanup = new Promise((resolve) => { finishCleanup = resolve; });
  let spawnError;
  let cleanupError;
  const signal = (name) => {
    try {
      return signalGroup(child.pid, name);
    } catch (error) {
      cleanupError = error.message;
      return true;
    }
  };
  const stop = (why) => {
    if (reason) return;
    reason = why;
    abandon = setTimeout(() => finishCleanup(null), 3 * graceMs);
    if (signal("SIGTERM")) {
      escalation = setTimeout(() => signal("SIGKILL"), graceMs);
    }
  };
  const interrupt = () => stop("Supervisor interrupted");
  const timeout = setTimeout(() => stop("Execution deadline expired"), Math.max(0, deadline - Date.now()));
  process.on("SIGINT", interrupt);
  process.on("SIGTERM", interrupt);
  for (const stream of ["stdout", "stderr"]) {
    child[stream].on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes <= maxOutput) output[stream].push(chunk);
      else stop("Provider output exceeded capture limit");
    });
  }
  child.stdin.on("error", () => stop("Provider did not consume input"));
  child.on("error", (error) => { spawnError = error.message; });
  const terminal = new Promise((resolve) => {
    child.once("close", (code, signal) => resolve({ code, signal }));
  });
  child.stdin.end(request);
  try {
    // Once cancellation begins, allow bounded cleanup even if a descendant holds a pipe.
    const exit = await Promise.race([terminal, cleanup]);
    if (signal(0)) {
      stop("Processes remained after CLI exit");
      await new Promise((resolve) => setTimeout(resolve, graceMs + 50));
    }
    if (Date.now() >= deadline && !reason) reason = "Execution deadline expired";
    const unknown = !exit || signal(0) || Boolean(cleanupError);
    return { ...exit, pid: child.pid, dispatchedAt, observedAt: Date.now(), reason,
      spawnError, cleanupError, unknown,
      stdout: Buffer.concat(output.stdout), stderr: Buffer.concat(output.stderr) };
  } finally {
    clearTimeout(timeout);
    clearTimeout(escalation);
    clearTimeout(abandon);
    process.off("SIGINT", interrupt);
    process.off("SIGTERM", interrupt);
    child.stdout.destroy();
    child.stderr.destroy();
    child.stdin.destroy();
    child.unref();
  }
}

