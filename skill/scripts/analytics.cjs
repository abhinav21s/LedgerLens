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
  if (true)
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
