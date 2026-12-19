const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parseStatement } = require("..");
const cases = require("./statement-cases.json");
test("six statement regressions", () => {
  const results = cases.map((s, i) =>
    parseStatement(
      s,
      i === 1 || i === 2 || i === 4 ? { dateFormat: "DMY" } : {},
    ),
  );
  const [sbi, short, csv, us, invalid, quarter] = results;
  for (const [r, count, credits, debits, status] of [
    [sbi, 5, "45125.00", "8098.00", "RECONCILED"],
    [short, 4, "20000.00", "1800.00", "MISMATCH"],
    [csv, 6, "30000.00", "4049.00", "MISMATCH"],
    [us, 5, "3549.99", "1642.49", "RECONCILED"],
    [invalid, 8, "25000.00", "3099.00", "PARTIALLY_RECONCILED"],
    [quarter, 18, "120000.00", "80944.00", "RECONCILED"],
  ]) {
    assert.equal(r.transactionCount, count);
    assert.equal(r.summaries[0].totalCredits, credits);
    assert.equal(r.summaries[0].totalDebits, debits);
    assert.equal(r.reconciliation.status, status);
  }
  assert.deepEqual(
    sbi.transactions.map((t) => t.balance),
    ["29401.00", "74401.00", "69401.00", "66902.00", "67027.00"],
  );
  assert.equal(sbi.reconciliation.verified, 5);
  assert.equal(sbi.rejectedRecords.length, 0);
  assert.equal(short.reconciliation.discrepancies[0].difference, "-500.00");
  assert.equal(csv.duplicates.length, 1);
  assert.equal(csv.duplicates[0].status, "EXACT_DUPLICATE");
  assert.equal(csv.summaries[0].openingBalance, "20000.00");
  assert.equal(us.metadata.bank, "Sample US Bank");
  assert.equal(us.transactions[0].transactionDate, "2026-12-01");
  assert.equal(invalid.transactions[2].transactionDate, null);
  assert.equal(invalid.transactions[6].type, "UNKNOWN");
  assert.equal(invalid.rejectedRecords.length, 2);
  assert.equal(quarter.recurringPayments.length, 3);
  assert.equal(quarter.reconciliation.verified, 18);
});
