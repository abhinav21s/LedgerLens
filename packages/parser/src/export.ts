import type { ParserResult } from "./index";
export function exportResult(result: ParserResult, format: string): string {
  if (format === "json") return JSON.stringify(result, null, 2);
  const header = [
    "Date",
    "Description",
    "Type",
    "Amount",
    "Balance",
    "Currency",
    "Category",
  ];
  const rows = result.transactions.map((t) => [
    t.transactionDate,
    t.description,
    t.type,
    t.amount,
    t.balance,
    t.currency,
    t.category,
  ]);
  if (format === "csv") {
    const cell = (value: string | null, i: number) => {
      let s = value ?? "";
      if (
        /^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(s) &&
        !([3, 4].includes(i) && /^-?\d+(?:\.\d+)?$/.test(s))
      )
        s = "'" + s;
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  }
  if (format !== "markdown") throw Error("Unknown export format");
  const safe = (s: string | null) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/([\\|\[\]*_!])/g, "\\$1")
      .replace(/\s+/g, " ");
  const lines = [
    "# LedgerLens statement report",
    "",
    "Period " +
      (result.metadata.statementStart ?? "unknown") +
      " to " +
      (result.metadata.statementEnd ?? "unknown"),
    "",
    "Reconciliation " + result.reconciliation.status,
    "",
    "Totals include suspected duplicates and classified review rows. Rows with unknown amounts or directions are excluded.",
    "",
  ];
  for (const s of result.summaries) {
    lines.push(
      "## " + (s.currency ?? "Unspecified currency"),
      "",
      s.totalTransactions +
        " transactions. Credits " +
        s.totalCredits +
        ", debits " +
        s.totalDebits +
        ", net " +
        s.netCashFlow +
        ".",
      "Opening " +
        (s.openingBalance ?? "unavailable") +
        ", closing " +
        (s.closingBalance ?? "unavailable") +
        ".",
      s.requiresReview + " transactions require review.",
      "",
    );
    for (const [k, v] of Object.entries(s.expensesByCategory))
      lines.push("- " + safe(k) + " " + v);
    lines.push("", "### Merchant spending", "");
    for (const m of s.statistics.merchant)
      lines.push(
        "- " + safe(m.name) + " " + m.total + " (" + m.count + " payments)",
      );
    lines.push("");
  }
  lines.push(
    "| " + header.join(" | ") + " |",
    "| " + header.map(() => "---").join(" | ") + " |",
  );
  for (const r of rows) lines.push("| " + r.map(safe).join(" | ") + " |");
  lines.push(
    "",
    "## Validation",
    "",
    result.rejectedRecords.length +
      " rejected records, " +
      result.duplicates.length +
      " duplicate flags, " +
      result.reconciliation.discrepancies.length +
      " discrepancies.",
  );
  for (const r of result.rejectedRecords)
    lines.push("- Line " + r.lineStart + " — " + safe(r.description));
  for (const d of result.reconciliation.discrepancies)
    lines.push(
      "- " +
        d.id +
        " — expected " +
        d.expectedBalance +
        ", actual " +
        d.actualBalance +
        ", difference " +
        d.difference,
    );
  for (const d of result.duplicates)
    lines.push(
      "- " + d.id + " matches " + d.matchedId + " — " + safe(d.reason),
    );
  for (const t of result.transactions)
    if (t.validation.requiresReview)
      lines.push(
        "- Review " +
          t.id +
          " at line " +
          t.source.lineStart +
          " — " +
          safe(t.confidence.reasons.join(", ")),
      );
  for (const r of result.recurringPayments)
    lines.push(
      "- " +
        safe(r.merchant) +
        " — " +
        r.frequency +
        " (" +
        r.occurrences +
        " occurrences)",
    );
  return lines.join("\n");
}
