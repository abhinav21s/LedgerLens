const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { parseStatement } = require("..");
const layouts = [
  ["State Bank of India", "Txn Date,Description,Debit,Credit,Balance"],
  ["HDFC Bank", "Date,Narration,Withdrawal Amt.,Deposit Amt.,Closing Balance"],
  [
    "ICICI Bank",
    "Transaction Date,Transaction Remarks,Withdrawal Amount,Deposit Amount,Balance",
  ],
  ["Axis Bank", "Tran Date,Particulars,DR,CR,BAL"],
  [
    "Kotak Mahindra Bank",
    "Transaction Date,Description,Withdrawal,Deposit,Balance",
  ],
  [
    "Punjab National Bank",
    "Txn Date,Particulars,Debit Amount,Credit Amount,Balance",
  ],
  ["Bank of Baroda", "Date,Particulars,Withdrawals,Deposits,Balance"],
  ["Canara Bank", "Txn Date,Description,Debit,Credit,Running Balance"],
  [
    "IDFC FIRST Bank",
    "Transaction Date,Particulars,Debit,Credit,Closing Balance",
  ],
  ["Federal Bank", "Date,Narration,Withdrawal,Deposit,Balance"],
];
for (const [bank, header] of layouts)
  test(bank + " synthetic labelled layout", () => {
    const r = parseStatement(
      [
        bank,
        "Opening Balance: INR 10",
        header,
        "2026-12-18,Shop,2.10,,7.90",
        "2026-12-19,Deposit,,100.00,107.90",
        "Closing Balance: INR 107.90",
      ].join("\n"),
    );
    assert.equal(r.metadata.bank, bank);
    assert.equal(r.reconciliation.status, "RECONCILED");
    assert.deepEqual(
      r.transactions.map((t) => [t.amount, t.type, t.balance]),
      [
        ["2.10", "DEBIT", "7.90"],
        ["100.00", "CREDIT", "107.90"],
      ],
    );
  });
