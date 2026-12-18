/** Each adapter describes the synthetic labelled layout exercised in banks.test.cjs.
 * Printed headings, not institution identity, determine the meaning of each field.
 */
export const adapters = [
  {
    name: "State Bank of India",
    date: "Txn Date",
    description: "Description",
    debit: "Debit",
    credit: "Credit",
    balance: "Balance",
  },
  {
    name: "HDFC Bank",
    date: "Date",
    description: "Narration",
    debit: "Withdrawal Amt.",
    credit: "Deposit Amt.",
    balance: "Closing Balance",
  },
  {
    name: "ICICI Bank",
    date: "Transaction Date",
    description: "Transaction Remarks",
    debit: "Withdrawal Amount",
    credit: "Deposit Amount",
    balance: "Balance",
  },
  {
    name: "Axis Bank",
    date: "Tran Date",
    description: "Particulars",
    debit: "DR",
    credit: "CR",
    balance: "BAL",
  },
  {
    name: "Kotak Mahindra Bank",
    date: "Transaction Date",
    description: "Description",
    debit: "Withdrawal",
    credit: "Deposit",
    balance: "Balance",
  },
  {
    name: "Punjab National Bank",
    date: "Txn Date",
    description: "Particulars",
    debit: "Debit Amount",
    credit: "Credit Amount",
    balance: "Balance",
  },
  {
    name: "Bank of Baroda",
    date: "Date",
    description: "Particulars",
    debit: "Withdrawals",
    credit: "Deposits",
    balance: "Balance",
  },
  {
    name: "Canara Bank",
    date: "Txn Date",
    description: "Description",
    debit: "Debit",
    credit: "Credit",
    balance: "Running Balance",
  },
  {
    name: "IDFC FIRST Bank",
    date: "Transaction Date",
    description: "Particulars",
    debit: "Debit",
    credit: "Credit",
    balance: "Closing Balance",
  },
  {
    name: "Federal Bank",
    date: "Date",
    description: "Narration",
    debit: "Withdrawal",
    credit: "Deposit",
    balance: "Balance",
  },
];
export function bankAdapter(heading: string) {
  const name = heading.trim().toLowerCase();
  return adapters.find((bank) => bank.name.toLowerCase() === name);
}
