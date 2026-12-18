import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  copyFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
const require = createRequire(import.meta.url);
const { parseStatement } = require("../packages/parser");
const base = resolve(process.argv[2] ?? "skill");
const dir = mkdtempSync(join(tmpdir(), "ledgerlens-test-"));
const example = (path) => readFileSync(join(base, "examples", path), "utf8");
const env =
  process.platform === "win32" ? { SystemRoot: process.env.SystemRoot } : {};

function execute(cwd, script, args, input, files = [], status = 0) {
  const allowed = [script, ...files].map(
    (f) => "--allow-fs-read=" + resolve(cwd, f),
  );
  const run = spawnSync(
    process.execPath,
    [
      "--disable-warning=ExperimentalWarning",
      "--experimental-permission",
      ...allowed,
      script,
      ...args,
    ],
    { cwd, env, input, encoding: "utf8", maxBuffer: 4 * 1024 * 1024 },
  );
  assert.equal(run.status, status, run.error?.message ?? run.stderr);
  if (status === 0) assert.equal(run.stderr, "");
  else {
    assert.ok(run.stderr.trim());
    assert.equal(run.stdout, "");
  }
  return run.stdout;
}
function alone(mode, args, input, file, status = 0) {
  const cwd = mkdtempSync(join(dir, mode));
  const script = mode + ".cjs";
  copyFileSync(join(base, "scripts", script), join(cwd, script));
  if (file) copyFileSync(join(base, "examples", file), join(cwd, file));
  return execute(cwd, script, args, input, file ? [file] : [], status);
}
try {
  const copied = join(dir, "skill");
  cpSync(base, copied, { recursive: true });
  const file = "examples/sample.txt";
  const json = execute(
    copied,
    "scripts/parser.cjs",
    ["--input", file, "--format", "json"],
    undefined,
    [file],
  );
  const result = JSON.parse(json),
    raw = example("sample.txt");
  assert.deepEqual(result, JSON.parse(example("expected-output.json")));
  assert.deepEqual(result, parseStatement(raw));
  assert.deepEqual(
    JSON.parse(alone("parser", ["--stdin", "--format", "json"], raw)),
    result,
  );
  assert.deepEqual(
    [
      result.engine,
      result.engineVersion,
      result.parsingStrategy,
      result.transactionCount,
    ],
    ["LedgerLens", "2.0.0", "TEXT", 7],
  );
  for (const r of [
    result,
    JSON.parse(
      alone("parser", ["--input", "sample.csv"], undefined, "sample.csv"),
    ),
  ]) {
    const s = r.summaries[0];
    assert.deepEqual(
      [
        s.currency,
        s.totalCredits,
        s.totalDebits,
        s.netCashFlow,
        s.openingBalance,
        s.expectedClosingBalance,
        s.closingBalance,
      ],
      ["INR", "3225.00", "725.00", "2500.00", "1000.00", "3500.00", "3550.00"],
    );
    assert.equal(r.reconciliation.status, "MISMATCH");
    assert.equal(r.duplicates.length, 1);
    assert.equal(r.rejectedRecords.length, 1);
  }
  const analytics = JSON.parse(
    alone(
      "analytics",
      ["--input", "expected-output.json"],
      undefined,
      "expected-output.json",
    ),
  );
  assert.deepEqual(
    analytics,
    JSON.parse(alone("analytics", ["--stdin"], json)),
  );
  assert.deepEqual(analytics.summaries, result.summaries);
  assert.equal(
    alone("export", ["--stdin", "--format", "markdown"], json).trimEnd(),
    example("sample-report.md").trimEnd(),
  );
  assert.deepEqual(
    JSON.parse(alone("export", ["--stdin", "--format", "json"], json)),
    result,
  );
  assert.match(
    alone(
      "export",
      ["--input", "expected-output.json", "--format", "csv"],
      undefined,
      "expected-output.json",
    ),
    /REFUND|Refund/,
  );
  for (const mode of ["analytics", "export"])
    alone(mode, ["--stdin"], "{broken", undefined, 2);
  alone("parser", ["--stdin"], "", undefined, 2);
  alone("parser", ["--stdin", "--strict"], raw, undefined, 2);
  const tricky = alone(
    "parser",
    ["--stdin"],
    'Date,Description,Debit,Currency\n2026-12-18,"=1+1, text",99999999999999999.99,USD',
  );
  assert.match(
    alone("export", ["--stdin", "--format", "csv"], tricky),
    /"'=1\+1, text",DEBIT,99999999999999999\.99/,
  );
  console.log(
    "Passed copied-folder command, isolated scripts, core parity, independent financial totals, CSV/JSON/Markdown exports and malformed-input checks.",
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
