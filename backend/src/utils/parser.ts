import { parseStatement } from "../../lib/parser";
export { parseStatement };

export interface ParsedTransaction {
  date: Date;
  description: string;
  amount: number;
  balanceAfter: number;
  confidence: number;
}

// The original single-record API uses DMY dates, signed amounts and numeric
// balances. Keep this conversion at the database/API boundary.
export function parseTransactionText(text: string): ParsedTransaction {
  const result = parseStatement(text, { dateFormat: "DMY" });
  const [t] = result.transactions;
  if (
    result.transactions.length !== 1 ||
    result.rejectedRecords.length ||
    !t.transactionDate ||
    t.amount === null
  ) {
    throw new Error("Expected one transaction with a valid date and amount");
  }
  const amount = Number(t.amount) * (t.type === "CREDIT" ? 1 : -1);
  const balanceAfter = Number(t.balance ?? 0);
  if (
    !Number.isSafeInteger(Math.round(amount * 100)) ||
    !Number.isSafeInteger(Math.round(balanceAfter * 100))
  ) {
    throw new Error("Amount exceeds legacy ledger precision");
  }
  return {
    date: new Date(t.transactionDate + "T00:00:00Z"),
    description: t.description || "Transaction",
    amount,
    balanceAfter,
    confidence: (2 + Number(!!t.description) + Number(t.balance !== null)) / 4,
  };
}
