# Transaction schema

Each transaction includes its ISO date and original date, value date, description, merchant, category, payment method, reference ID, amount, type, currency and post-transaction balance. Monetary values use decimal strings. The direction determines the sign of cash flow. Missing normalized fields use null or UNKNOWN. Source ranges are one-based and inclusive. JSON records also have sequential transaction IDs.

The result includes metadata, transactions, per-currency summaries, reconciliation, duplicates, anomalies, recurringPayments, warnings, ignoredLines and rejectedRecords. Each rejected record includes its original text, source range, error and suggested correction. Masking is best effort. Review free text before sharing.
