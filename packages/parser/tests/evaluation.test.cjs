const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parseStatement } = require("..");
test("labelled evaluation across 15 independently rendered text and table layouts", () => {
  // Generate expected fields before serialization, separately from the parser.
  const layouts = [
    "iso",
    "named",
    "day-first",
    "year-first",
    "short",
    "negative",
    "suffix",
    "euro",
    "json",
    "csv",
    "tsv",
    "pipe",
    "wrapped",
    "spreadsheet",
    "fixed",
  ];
  let total = 0;
  for (const layout of layouts) {
    const rows = [],
      labels = [];
    const sep =
      layout === "pipe"
        ? "|"
        : layout === "tsv" || layout === "spreadsheet"
          ? "\t"
          : ",";
    const table = ["csv", "tsv", "pipe", "spreadsheet"].includes(layout);
    if (table)
      rows.push(
        ["Date", "Description", "Amount", "Type", "Currency"].join(sep),
      );
    if (layout === "fixed")
      rows.push("Date        Description       Debit       Credit");
    for (let i = 0; i < 700; i++) {
      const day = 18 + (i % 10),
        date = "2026-12-" + day,
        credit = i % 3 === 0 && layout !== "negative",
        type = credit ? "CREDIT" : "DEBIT";
      const amount =
          String(5 + (i % 93)) + "." + String((i * 17) % 100).padStart(2, "0"),
        desc = "Store " + String.fromCharCode(65 + (i % 26));
      labels.push([date, amount, type]);
      if (table) {
        rows.push([date, desc, amount, type, "INR"].join(sep));
        continue;
      }
      if (layout === "json") {
        rows.push({ date, description: desc, amount, type, currency: "INR" });
        continue;
      }
      if (layout === "fixed") {
        rows.push(
          date.padEnd(12) +
            desc.padEnd(18) +
            (credit ? "" : amount).padEnd(12) +
            (credit ? amount : ""),
        );
        continue;
      }
      const d =
        layout === "named"
          ? day + " December 2026"
          : layout === "day-first"
            ? day + ".12.2026"
            : layout === "year-first"
              ? date.replaceAll("-", "/")
              : layout === "short"
                ? day + "-DEC-26"
                : date;
      const flag = credit ? "CR" : "DR";
      const value = layout === "euro" ? "€" + amount.replace(".", ",") : amount;
      rows.push(
        d +
          " " +
          desc +
          (layout === "wrapped" ? "\n   " : " ") +
          (layout === "negative"
            ? "-" + value
            : layout === "suffix"
              ? value + " " + flag
              : flag + " " + value),
      );
    }
    const r = parseStatement(
      layout === "json" ? JSON.stringify(rows) : rows.join("\n"),
    );
    assert.equal(r.rejectedRecords.length, 0, layout);
    assert.deepEqual(
      r.transactions.map((t) => [t.transactionDate, t.amount, t.type]),
      labels,
      layout,
    );
    total += labels.length;
  }
  assert.equal(total, 10500);
});

test("date metadata, date-filtered analytics, zero columns, malformed records and thresholds", () => {
  const r = parseStatement(
    "Statement period 2026-12-01 to 2026-12-31\n18/12 Shop DR 2.00\n19/12 Shop DR 4.00",
    { fromDate: "2026-12-19" },
  );
  assert.equal(r.metadata.statementStart, "2026-12-01");
  assert.equal(r.transactions[0].transactionDate, "2026-12-18");
  assert.equal(r.summaries[0].statistics.averageAmount, "4.00");
  assert.equal(r.summaries[0].totalDebits, "6.00");
  const z = parseStatement(
    "Date,Description,Debit,Credit\n2026-12-18,Shop,0.00,13.22",
  );
  assert.equal(z.transactions[0].type, "CREDIT");
  const bad = parseStatement("2026-12-18,Shop,20.00");
  assert.equal(bad.rejectedRecords.length, 1);
  assert.equal(bad.transactions.length, 0);
  const balOnly = parseStatement("2026-12-18 SWIGGY DR Balance 450.00")
    .transactions[0];
  assert.equal(balOnly.amount, null);
  assert.equal(balOnly.balance, "450.00");
  assert.equal(
    parseStatement("2026-12-18 Shop DR $2.00", { currency: "CAD" })
      .transactions[0].currency,
    "CAD",
  );
  const exact = parseStatement(
    '[{"date":"2026-12-18","description":"Shop","debit":99999999999999999.99}]',
  );
  assert.equal(exact.transactions[0].amount, "99999999999999999.99");
  const history = parseStatement(
    [1, 2, 3, 4, 5, 6]
      .map((i) => "2026-12-0" + i + " ATM DR " + (i === 6 ? "1000" : "5"))
      .join("\n"),
  );
  assert.ok(history.anomalies.some((a) => a.reason.includes("prior mean")));
  assert.equal(history.summaries[0].statistics.highestDebit, "1000.00");
  assert.throws(() =>
    parseStatement("x", { confidenceWeights: { balance: -10 } }),
  );
});
