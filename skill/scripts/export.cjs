// tools/cli.mjs
var import_node_util = require("node:util");
var import_node_fs = require("node:fs");

// packages/parser/src/banks.ts
var adapters = [
  {
    name: "State Bank of India",
    date: "Txn Date",
    description: "Description",
    debit: "Debit",
    credit: "Credit",
    balance: "Balance"
  },
  {
    name: "HDFC Bank",
    date: "Date",
    description: "Narration",
    debit: "Withdrawal Amt.",
    credit: "Deposit Amt.",
    balance: "Closing Balance"
  },
  {
    name: "ICICI Bank",
    date: "Transaction Date",
    description: "Transaction Remarks",
    debit: "Withdrawal Amount",
    credit: "Deposit Amount",
    balance: "Balance"
  },
  {
    name: "Axis Bank",
    date: "Tran Date",
    description: "Particulars",
    debit: "DR",
    credit: "CR",
    balance: "BAL"
  },
  {
    name: "Kotak Mahindra Bank",
    date: "Transaction Date",
    description: "Description",
    debit: "Withdrawal",
    credit: "Deposit",
    balance: "Balance"
  },
  {
    name: "Punjab National Bank",
    date: "Txn Date",
    description: "Particulars",
    debit: "Debit Amount",
    credit: "Credit Amount",
    balance: "Balance"
  },
  {
    name: "Bank of Baroda",
    date: "Date",
    description: "Particulars",
    debit: "Withdrawals",
    credit: "Deposits",
    balance: "Balance"
  },
  {
    name: "Canara Bank",
    date: "Txn Date",
    description: "Description",
    debit: "Debit",
    credit: "Credit",
    balance: "Running Balance"
  },
  {
    name: "IDFC FIRST Bank",
    date: "Transaction Date",
    description: "Particulars",
    debit: "Debit",
    credit: "Credit",
    balance: "Closing Balance"
  },
  {
    name: "Federal Bank",
    date: "Date",
    description: "Narration",
    debit: "Withdrawal",
    credit: "Deposit",
    balance: "Balance"
  }
];

// packages/parser/src/normalize.ts
var months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

// packages/parser/src/input.ts
var columns = /* @__PURE__ */ Object.create(null);
for (const [key, names] of Object.entries({
  date: ["date", "txn date", "transaction date", "posting date", "tran date"],
  valueDate: ["value date"],
  description: [
    "description",
    "narration",
    "particulars",
    "remarks",
    "transaction remarks",
    "details"
  ],
  debit: [
    "debit",
    "withdrawal",
    "withdrawals",
    "withdrawal amt",
    "debit amount"
  ],
  credit: ["credit", "deposit", "deposits", "deposit amt", "credit amount"],
  balance: ["balance", "closing balance", "running balance", "balance after"],
  amount: ["amount", "transaction amount"],
  type: ["type", "dr cr", "direction"],
  reference: ["reference", "reference id", "chq ref no", "ref no", "cheque no"],
  currency: ["currency"],
  account: ["account", "account number"]
}))
  for (const name of [key, ...names])
    columns[name.toLowerCase().replace(/[^a-z]/g, "")] = key;

// packages/parser/src/index.ts
var maxInput = 16 * 1024 * 1024;
var bankNames = adapters.map((b) => b.name);

// packages/parser/src/export.ts
function exportResult(result, format) {
  if (format === "json") return JSON.stringify(result, null, 2);
  const header = [
    "Date",
    "Description",
    "Type",
    "Amount",
    "Balance",
    "Currency",
    "Category"
  ];
  const rows = result.transactions.map((t) => [
    t.transactionDate,
    t.description,
    t.type,
    t.amount,
    t.balance,
    t.currency,
    t.category
  ]);
  if (format === "csv") {
    const cell = (value, i) => {
      let s = value ?? "";
      if (/^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(s) && !([3, 4].includes(i) && /^-?\d+(?:\.\d+)?$/.test(s)))
        s = "'" + s;
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  }
  if (format !== "markdown") throw Error("Unknown export format");
  const safe = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/([\\|\[\]*_!])/g, "\\$1").replace(/\s+/g, " ");
  const lines = [
    "# LedgerLens statement report",
    "",
    "Period " + (result.metadata.statementStart ?? "unknown") + " to " + (result.metadata.statementEnd ?? "unknown"),
    "",
    "Reconciliation " + result.reconciliation.status,
    "",
    "Totals include suspected duplicates and classified review rows. Rows with unknown amounts or directions are excluded.",
    ""
  ];
  for (const s of result.summaries) {
    lines.push(
      "## " + (s.currency ?? "Unspecified currency"),
      "",
      s.totalTransactions + " transactions. Credits " + s.totalCredits + ", debits " + s.totalDebits + ", net " + s.netCashFlow + ".",
      "Opening " + (s.openingBalance ?? "unavailable") + ", closing " + (s.closingBalance ?? "unavailable") + ".",
      s.requiresReview + " transactions require review.",
      ""
    );
    for (const [k, v] of Object.entries(s.expensesByCategory))
      lines.push("- " + safe(k) + " " + v);
    lines.push("", "### Merchant spending", "");
    for (const m of s.statistics.merchant)
      lines.push(
        "- " + safe(m.name) + " " + m.total + " (" + m.count + " payments)"
      );
    lines.push("");
  }
  lines.push(
    "| " + header.join(" | ") + " |",
    "| " + header.map(() => "---").join(" | ") + " |"
  );
  for (const r of rows) lines.push("| " + r.map(safe).join(" | ") + " |");
  lines.push(
    "",
    "## Validation",
    "",
    result.rejectedRecords.length + " rejected records, " + result.duplicates.length + " duplicate flags, " + result.reconciliation.discrepancies.length + " discrepancies."
  );
  for (const r of result.rejectedRecords)
    lines.push("- Line " + r.lineStart + " \u2014 " + safe(r.description));
  for (const d of result.reconciliation.discrepancies)
    lines.push(
      "- " + d.id + " \u2014 expected " + d.expectedBalance + ", actual " + d.actualBalance + ", difference " + d.difference
    );
  for (const d of result.duplicates)
    lines.push(
      "- " + d.id + " matches " + d.matchedId + " \u2014 " + safe(d.reason)
    );
  for (const t of result.transactions)
    if (t.validation.requiresReview)
      lines.push(
        "- Review " + t.id + " at line " + t.source.lineStart + " \u2014 " + safe(t.confidence.reasons.join(", "))
      );
  for (const r of result.recurringPayments)
    lines.push(
      "- " + safe(r.merchant) + " \u2014 " + r.frequency + " (" + r.occurrences + " occurrences)"
    );
  return lines.join("\n");
}

// tools/cli.mjs
async function main() {
  const { values: v } = (0, import_node_util.parseArgs)({
    options: {
      input: { type: "string" },
      stdin: { type: "boolean" },
      format: { type: "string" },
      "date-format": { type: "string" },
      "input-format": { type: "string" },
      currency: { type: "string" },
      order: { type: "string" },
      "from-date": { type: "string" },
      "to-date": { type: "string" },
      summary: { type: "boolean" },
      validate: { type: "boolean" },
      duplicates: { type: "boolean" },
      mask: { type: "boolean" },
      strict: { type: "boolean" }
    }
  });
  if (Boolean(v.stdin) === Boolean(v.input))
    throw Error("Choose --stdin or --input FILE");
  const source = v.stdin ? process.stdin : (0, import_node_fs.createReadStream)(v.input);
  const chunks = [];
  let size = 0;
  for await (const chunk of source) {
    size += chunk.length;
    if (size > (false ? 16 : 256) * 1024 * 1024)
      throw Error("Input exceeds size limit");
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  const result = false ? parseStatement(raw, {
    dateFormat: v["date-format"],
    inputFormat: v["input-format"],
    currency: v.currency,
    order: v.order,
    fromDate: v["from-date"],
    toDate: v["to-date"],
    maskSensitiveData: !!v.mask,
    strictMode: !!v.strict
  }) : JSON.parse(raw);
  if (!Array.isArray(result?.transactions) || !Array.isArray(result?.summaries) || !result.reconciliation)
    throw Error("Expected LedgerLens parser result");
  let out;
  if (false)
    out = JSON.stringify(
      {
        summaries: result.summaries,
        reconciliation: result.reconciliation,
        duplicates: result.duplicates,
        recurringPayments: result.recurringPayments,
        anomalies: result.anomalies
      },
      null,
      2
    );
  else if (v.summary || v.validate || v.duplicates)
    out = JSON.stringify(
      v.summary ? result.summaries : v.validate ? result.reconciliation : result.duplicates,
      null,
      2
    );
  else out = exportResult(result, v.format ?? "json");
  process.stdout.write(out + "\n");
}
main().catch((e) => {
  process.stderr.write(
    (e instanceof SyntaxError ? "Malformed JSON" : e.code ? "Cannot read input" : e.message) + "\n"
  );
  process.exitCode = 2;
});
