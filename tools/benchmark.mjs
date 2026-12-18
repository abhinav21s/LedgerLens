import { spawnSync } from "node:child_process";
import { cpus, platform, arch } from "node:os";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { parseStatement } = require("../packages/parser");
if (process.argv[2]) {
  const count = Number(process.argv[2]),
    rows = [
      "Opening Balance: INR 1000.00",
      "Date,Description,Amount,Type,Balance,Reference",
    ];
  const expected = [];
  let balance = 100000;
  const money = (n) =>
    (n < 0 ? "-" : "") +
    Math.floor(Math.abs(n) / 100) +
    "." +
    String(Math.abs(n) % 100).padStart(2, "0");
  for (let i = 0; i < count; i++) {
    const n = 1 + ((i * 37) % 25000),
      cr = i % 3 === 0;
    balance += cr ? n : -n;
    const date = new Date(Date.UTC(2020, 0, 1 + Math.floor(i / 100)))
      .toISOString()
      .slice(0, 10);
    expected.push([date, money(n), cr ? "CREDIT" : "DEBIT", money(balance)]);
    rows.push(
      [
        date,
        "Store " + (i % 117),
        money(n),
        cr ? "CR" : "DR",
        money(balance),
        String(i).padStart(12, "0"),
      ].join(","),
    );
  }
  rows.push("Closing Balance: INR " + money(balance));
  const input = rows.join("\n"),
    start = performance.now(),
    r = parseStatement(input, { order: "ASC" }),
    ms = performance.now() - start;
  const good = [0, 0, 0, 0];
  let exact = 0;
  for (const [i, t] of r.transactions.entries()) {
    const values = [t.transactionDate, t.amount, t.type, t.balance];
    const checks = values.map((v, j) => v === expected[i]?.[j]);
    checks.forEach((v, j) => {
      if (v) good[j]++;
    });
    if (checks.every(Boolean)) exact++;
  }
  console.log(
    JSON.stringify({
      count,
      ms: Math.round(ms),
      perSecond: Math.round((count * 1000) / ms),
      peakMiB: Math.round(process.resourceUsage().maxRSS / 1024),
      extracted: r.transactions.length,
      exact,
      correctFields: good,
      verified: r.reconciliation.verified,
      rejected: r.rejectedRecords.length,
      duplicateFlags: r.duplicates.length,
      status: r.reconciliation.status,
    }),
  );
} else {
  const results = [100, 1000, 10000, 50000, 100000].map((n) => {
    const p = spawnSync(process.execPath, [import.meta.filename, String(n)], {
      encoding: "utf8",
    });
    if (p.status !== 0) throw Error(p.stderr);
    return JSON.parse(p.stdout);
  });
  const lines = [
    "# Synthetic parser benchmark",
    "",
    cpus()[0].model +
      " · " +
      arch() +
      " · " +
      platform() +
      " · Node " +
      process.version,
    "",
    "Each size ran once in a fresh process. Wall time covers parsing and analytics. Peak RSS covers the entire process, including the labelled dataset. A deterministic integer generator supplies independent expected dates, amounts, directions and balances for labelled CSV rows. This workload contains unique references and no planted duplicates. Results describe this workload only.",
    "",
    "| Rows | Time (ms) | Rows/s | Peak MiB | Exact rows | Balances verified | Rejected | Duplicate flags |",
    "|---:|---:|---:|---:|---:|---:|---:|---:|",
    ...results.map(
      (r) =>
        "| " +
        [
          r.count,
          r.ms,
          r.perSecond,
          r.peakMiB,
          r.exact,
          r.verified,
          r.rejected,
          r.duplicateFlags,
        ].join(" | ") +
        " |",
    ),
    "",
  ];
  writeFileSync("packages/parser/benchmarks.md", lines.join("\n"));
  console.table(results);
  if (
    results.some(
      (r) =>
        r.extracted !== r.count ||
        r.exact !== r.count ||
        r.verified !== r.count ||
        r.status !== "RECONCILED",
    )
  )
    process.exitCode = 1;
}
