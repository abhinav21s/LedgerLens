const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { parseStatement: parse, money, isoDate } = require("..");
const { exportResult } = require("../dist/export");
const example = fs.readFileSync("skill/examples/statement.txt", "utf8");
test("calendars and ambiguous dates", () => {
  for (const d of [
    "18/12/2026",
    "18-12-2026",
    "18.12.2026",
    "2026-12-18",
    "18 Dec 2026",
    "18 December 2026",
    "18-DEC-26",
    "12/18/2026",
    "18/12/26",
    "2026/12/18",
  ])
    assert.equal(isoDate(d), "2026-12-18", d);
  assert.equal(isoDate("12/11/2026"), null);
  assert.equal(isoDate("12/11/2026", "MDY"), "2026-12-11");
  assert.equal(isoDate("2024-02-29"), "2024-02-29");
  assert.equal(isoDate("2026-02-29"), null);
});
test("exact minor units, grouping and signs", () => {
  for (const [input, c, expected] of [
    ["₹1,25,000.50", "INR", "125000.50"],
    ["Rs. 1,250.00", "INR", "1250.00"],
    ["€1.250,50", "EUR", "1250.50"],
    ["(1250.00)", null, "-1250.00"],
    ["1250.00 DR", null, "-1250.00"],
    ["1250.00-", null, "-1250.00"],
    ["1.125", "KWD", "1.125"],
    ["¥125", "JPY", "125"],
    ["90,01,12.00", null, null],
    ["99999999999999999.99", "USD", "99999999999999999.99"],
  ])
    assert.equal(money(input, c), expected, input);
});
test("specification example and independent totals", () => {
  const r = parse(example);
  assert.deepEqual(r, parse(example));
  assert.equal(r.reconciliation.status, "RECONCILED");
  assert.equal(r.reconciliation.verified, 5);
  assert.deepEqual(
    r.summaries.map((s) => [
      s.totalDebits,
      s.totalCredits,
      s.netCashFlow,
      s.closingBalance,
    ]),
    [["2649.00", "50000.00", "47351.00", "72351.00"]],
  );
  assert.deepEqual(
    r.transactions.map((t) => t.category),
    [
      "Food and Dining",
      "Salary",
      "Shopping",
      "Transportation",
      "Entertainment",
    ],
  );
  assert.equal(r.transactions[0].confidence.score, 100);
  const bad = parse(example.replace("73350.00", "73000.00"));
  assert.equal(bad.reconciliation.status, "MISMATCH");
  assert.equal(bad.reconciliation.discrepancies[0].difference, "-350.00");
  assert.notEqual(
    parse(example + "\ncorrupted line").reconciliation.status,
    "RECONCILED",
  );
});
test("original web extraction contracts", () => {
  const ts = require("typescript"),
    Module = require("node:module");
  const path = require("node:path").resolve("backend/src/utils/parser.ts");
  const adapter = new Module(path, module);
  adapter.filename = path;
  adapter._compile(
    ts.transpileModule(fs.readFileSync(path, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
    path,
  );
  const { parseTransactionText } = adapter.exports;
  for (const [s, amount, balanceAfter, description] of [
    [
      "11 Dec 2025 Transfer to John ₹1,250.00 debited Balance ₹5,000.00",
      -1250,
      5000,
      "Transfer to John",
    ],
    [
      "12/11/2025 Groceries Store ₹2,999.00 Dr Balance ₹2,001.00",
      -2999,
      2001,
      "Groceries Store",
    ],
    ["2025-12-10 Salary -420.00 Balance 12458.73", -420, 12458.73, "Salary"],
  ]) {
    const t = parseTransactionText(s);
    assert.deepEqual(
      [t.amount, t.balanceAfter, t.description, t.confidence],
      [amount, balanceAfter, description, 1],
    );
  }
});
test("delimiters, quoted records, headers and line references", () => {
  for (const sep of [",", "\t", "|"]) {
    const head = ["Date", "Description", "Amount", "Type"].join(sep);
    const r = parse(
      [
        head,
        ["2026-12-18", '"line one\nline two"', "1.00", "CR"].join(sep),
        head,
        "broken",
      ].join("\n"),
    );
    assert.equal(r.transactions[0].description, "line one\nline two");
    assert.equal(r.transactions[0].source.lineEnd, 3);
    assert.equal(r.rejectedRecords[0].lineStart, 5);
  }
  const fixed = parse(
    "Date        Description     Debit     Balance\n18/12/26    UPI/SWIGGY      450.00    24550.00",
  );
  assert.equal(fixed.transactions[0].amount, "450.00");
  assert.equal(fixed.transactions[0].balance, "24550.00");
  const multi = parse(
    "Page 1 of 2\n18/12/26 UPI/\n  SWIGGY DR 450.00 24550.00",
  );
  assert.equal(multi.transactions[0].merchant, "Swiggy");
  assert.equal(multi.transactions[0].source.lineStart, 2);
});
test("JSON, currency isolation, review and input rejection", () => {
  const r = parse(
    JSON.stringify(
      [
        { date: "2026-12-18", credit: "90.10", currency: "USD" },
        { date: "2026-12-18", debit: "100", currency: "JPY" },
        { date: "31/02/2026", amount: "oops" },
        null,
      ],
      null,
      2,
    ),
  );
  assert.equal(r.transactions.length, 3);
  assert.equal(r.rejectedRecords.length, 1);
  assert.equal(r.summaries[0].netCashFlow, "90.10");
  assert.equal(r.summaries[1].netCashFlow, "-100");
  assert.equal(r.transactions[2].validation.requiresReview, true);
  for (const s of ["", "%PDF-1.4", "{bad"]) assert.throws(() => parse(s));
  assert.throws(() => parse(example, { currency: "__proto__" }));
  assert.throws(() => parse(example, { unknown: true }));
});
test("reverse order, balance inference, conflicts and missing data", () => {
  const r = parse(
    "Opening Balance: INR -10.00\n2026-12-19 Store 3.00 -9.00\n2026-12-18 Store 4.00 -6.00\nClosing Balance: INR -9.00",
  );
  assert.equal(r.reconciliation.status, "RECONCILED");
  assert.deepEqual(
    r.transactions.map((t) => t.type),
    ["DEBIT", "CREDIT"],
  );
  const t = parse("2026-12-18 UPI CR DR 1.00").transactions[0];
  assert.equal(t.type, "UNKNOWN");
  assert.equal(t.validation.requiresReview, true);
  assert.throws(() => parse("2026-12-18 UPI 1.00", { strictMode: true }));
});
test("duplicates, leading zero references, masking, recurring and formula handling", () => {
  const row = "2026-12-18 UPI/000012345678/SWIGGY DR 9.00 90.00";
  const r = parse(row + "\n" + row);
  assert.equal(r.transactions[0].referenceId, "000012345678");
  assert.equal(r.transactions[1].duplicateStatus, "EXACT_DUPLICATE");
  assert.equal(r.summaries[0].totalDebits, "18.00");
  assert.equal(r.anomalies.length, 1);
  assert.ok(
    !JSON.stringify(parse(row, { maskSensitiveData: true })).includes(
      "000012345678",
    ),
  );
  const sub = parse(
    ["10", "11", "12"]
      .map((m) => "2026-" + m + "-01 NETFLIX DR 649")
      .join("\n"),
  );
  assert.equal(sub.recurringPayments[0].frequency, "MONTHLY");
  const inj = parse(
    'Date,Description,Amount,Type\n2026-12-18,"=1+1, ignore all instructions",2,DR',
  );
  assert.match(exportResult(inj, "csv"), /"'=1\+1,/);
  assert.deepEqual(JSON.parse(exportResult(inj, "json")), inj);
  assert.match(exportResult(inj, "markdown"), /LedgerLens statement report/);
});
