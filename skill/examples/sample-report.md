# LedgerLens statement report

Period 2026-12-18 to 2026-12-19

Reconciliation MISMATCH

Totals include suspected duplicates and classified review rows. Rows with unknown amounts or directions are excluded.

## INR

7 transactions. Credits 3225.00, debits 725.00, net 2500.00.
Opening 1000.00, closing 3550.00.
2 transactions require review.

- Food and Dining 125.00
- Cash Withdrawal 500.00
- Transfer 100.00

### Merchant spending

- Swiggy 125.00 (1 payments)
- ATM Withdrawal 500.00 (1 payments)
- IMPS/000000000103 Transfer 100.00 (2 payments)

| Date | Description | Type | Amount | Balance | Currency | Category |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-18 | SALARY | CREDIT | 3000.00 | 4000.00 | INR | Salary |
| 2026-12-18 | UPI/000000000101/SWIGGY Lunch | DEBIT | 125.00 | 3875.00 | INR | Food and Dining |
| 2026-12-18 | ATM Withdrawal | DEBIT | 500.00 | 3375.00 | INR | Cash Withdrawal |
| 2026-12-19 | NEFT/000000000102 Project reimbursement | CREDIT | 200.00 | 3575.00 | INR | Transfer |
| 2026-12-19 | IMPS/000000000103 Transfer | DEBIT | 50.00 | 3525.00 | INR | Transfer |
| 2026-12-19 | IMPS/000000000103 Transfer | DEBIT | 50.00 | 3525.00 | INR | Transfer |
| 2026-12-19 | Refund | CREDIT | 25.00 | 3550.00 | INR | Refund |

## Validation

1 rejected records, 1 duplicate flags, 2 discrepancies.
- Line 10 — No recognizable transaction fields
- txn-6 — expected 3475.00, actual 3525.00, difference 50.00
- closing-INR — expected 3500.00, actual 3550.00, difference 50.00
- txn-6 matches txn-5 — Matching date, amount, direction, details and reference or balance
- Review txn-5 at line 7 — Valid transaction date, Valid amount, Direction from INDICATOR, Description present, Recognized structure, Running balance verified
- Review txn-6 at line 8 — Valid transaction date, Valid amount, Direction from INDICATOR, Description present, Recognized structure, Running balance mismatch
