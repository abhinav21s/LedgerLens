import {
  mkdtempSync,
  copyFileSync,
  readFileSync,
  unlinkSync,
  rmdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
const base = resolve(process.argv[2] ?? "dist/ledgerlens-skill");
const dir = mkdtempSync(join(tmpdir(), "ledgerlens-")),
  file = join(dir, "script.cjs");
function run(mode, input, ...args) {
  copyFileSync(join(base, "scripts", mode + ".cjs"), file);
  try {
    const p = spawnSync(process.execPath, [file, "--stdin", ...args], {
      cwd: dir,
      input,
      encoding: "utf8",
    });
    assert.equal(p.status, 0, p.stderr);
    return p.stdout;
  } finally {
    unlinkSync(file);
  }
}
try {
  const input = readFileSync(join(base, "examples/statement.txt"), "utf8"),
    json = run("parser", input);
  const result = JSON.parse(json);
  assert.deepEqual(
    result,
    JSON.parse(readFileSync(join(base, "examples/parsed-output.json"), "utf8")),
  );
  assert.equal(result.transactions.length, 5);
  assert.equal(result.reconciliation.verified, 5);
  assert.equal(
    JSON.parse(run("analytics", json)).summaries[0].netCashFlow,
    "47351.00",
  );
  assert.match(
    run("export", json, "--format", "csv"),
    /2026-12-18,UPI\/SWIGGY,DEBIT,450.00/,
  );
  assert.equal(
    run("export", json, "--format", "markdown").trim(),
    readFileSync(join(base, "examples/report.md"), "utf8").trim(),
  );
  console.log(
    "Verified isolated parser, analytics, CSV and Markdown workflow.",
  );
} finally {
  rmdirSync(dir);
}
