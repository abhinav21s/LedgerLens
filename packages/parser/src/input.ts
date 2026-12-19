import { bankAdapter } from "./banks";
import { datePattern, type DateFormat } from "./normalize";
export type Fields = Record<string, string>;
export interface Row {
  fields: Fields;
  raw: string;
  lineStart: number;
  lineEnd: number;
  strategy: string;
  error?: string;
}
export const formats = [
  "AUTO",
  "TEXT",
  "CSV",
  "TSV",
  "PIPE",
  "FIXED",
  "JSON",
] as const;
export type Format = (typeof formats)[number];
const columns: Record<string, string> = Object.create(null);
for (const [key, names] of Object.entries({
  date: ["date", "txn date", "transaction date", "posting date", "tran date"],
  valueDate: ["value date"],
  description: [
    "description",
    "narration",
    "particulars",
    "remarks",
    "transaction remarks",
    "details",
  ],
  debit: [
    "debit",
    "withdrawal",
    "withdrawals",
    "withdrawal amt",
    "debit amount",
  ],
  credit: ["credit", "deposit", "deposits", "deposit amt", "credit amount"],
  balance: ["balance", "closing balance", "running balance", "balance after"],
  amount: ["amount", "transaction amount"],
  type: ["type", "dr cr", "direction"],
  reference: ["reference", "reference id", "chq ref no", "ref no", "cheque no"],
  currency: ["currency"],
  account: ["account", "account number"],
}))
  for (const name of [key, ...names])
    columns[name.toLowerCase().replace(/[^a-z]/g, "")] = key;
const column = (s: string) =>
  columns[s.toLowerCase().replace(/[^a-z]/g, "")] ?? "";
export function records(input: string, requested: Format, bank?: string) {
  const lines = input.normalize("NFKC").replace(/\r\n?/g, "\n").split("\n");
  const rows: Row[] = [],
    ignored: { line: number; reason: string }[] = [];
  const balances: { kind: string; raw: string; line: number }[] = [];
  const meta: { bank?: string; currency?: string; dateFormat?: DateFormat } =
    {};
  const preamble = lines.slice(0, 100).map((s) => s.trim());
  const namedBank = preamble
    .find((s) => /^bank\s*:/i.test(s))
    ?.split(":")
    .slice(1)
    .join(":")
    .trim();
  const adapter = bankAdapter(
    bank ?? namedBank ?? lines.slice(0, 100).find((s) => bankAdapter(s)) ?? "",
  );
  const aliases = new Map(
    Object.entries(adapter ?? {})
      .filter(([key]) => key !== "name")
      .map(([key, name]) => [name.toLowerCase(), key]),
  );
  const headerKey = (s: string) => aliases.get(s.toLowerCase()) ?? column(s);
  const periodLine = lines
    .slice(0, 100)
    .find((s) => /^statement period\b/i.test(s.trim()));
  const periodDates =
    periodLine?.match(new RegExp(datePattern.source, "gi")) ?? [];
  const period = { start: periodDates[0], end: periodDates[1] };
  let format = requested;
  if (format === "AUTO") {
    const head =
      lines
        .slice(0, 100)
        .find(
          (s) =>
            /date/i.test(s) &&
            /amount|debit|credit|balance|description|narration|particulars|remarks/i.test(
              s,
            ),
        ) ??
      lines.find(
        (s) =>
          s.trim() && !/^(?:opening|closing) balance|^page |statement/i.test(s),
      ) ??
      "";
    format = /^[\s]*[[{]/.test(input)
      ? "JSON"
      : head.includes("\t")
        ? "TSV"
        : head.includes("|")
          ? "PIPE"
          : head.includes(",") &&
              (!datePattern.test(head) || /^\s*"?[\d./-]+"?\s*,/.test(head))
            ? "CSV"
            : /date\s{2,}/i.test(head)
              ? "FIXED"
              : "TEXT";
  }
  if (format === "JSON") {
    let data;
    try {
      data = JSON.parse(input, (key, value, context?: { source?: string }) => {
        if (
          typeof value === "number" &&
          ["amount", "debit", "credit", "balance"].includes(column(key))
        )
          return context?.source ?? value;
        return value;
      });
    } catch {
      throw Error("Invalid JSON statement");
    }
    const list = Array.isArray(data) ? data : data?.transactions;
    if (!Array.isArray(list))
      throw Error("Expected a JSON array or transactions array");
    // Locate each top-level record without confusing nested objects or escaped quotes.
    const start = Array.isArray(data)
      ? input.indexOf("[")
      : input.search(/"transactions"\s*:\s*\[/);
    let pos = input.indexOf("[", start) + 1,
      line = input.slice(0, pos).split("\n").length;
    for (const item of list) {
      while (/[\s,]/.test(input[pos] ?? "!")) {
        if (input[pos++] === "\n") line++;
      }
      const begin = pos,
        first = line;
      let depth = 0,
        quoted = false;
      for (; pos < input.length; pos++) {
        const ch = input[pos];
        if (!quoted && !depth && (ch === "," || ch === "]")) break;
        if (ch === "\n") line++;
        if (quoted && ch === "\\") {
          pos++;
          continue;
        }
        if (ch === '"') quoted = !quoted;
        if (!quoted && /[[{]/.test(ch)) depth++;
        if (!quoted && /[\]}]/.test(ch)) depth--;
      }
      const raw = input.slice(begin, pos).trimEnd(),
        fields: Fields = {};
      let error = "";
      if (!item || typeof item !== "object" || Array.isArray(item))
        error = "Expected transaction object";
      else
        for (const [key, v] of Object.entries(item)) {
          if (
            typeof v === "number" &&
            (!Number.isSafeInteger(v) || column(key) === "reference")
          )
            error =
              "Use quoted strings for precise monetary values and references";
          if (v != null && column(key)) fields[column(key)] = String(v);
        }
      rows.push({
        fields,
        raw,
        lineStart: first,
        lineEnd: first + raw.split("\n").length - 1,
        strategy: "JSON",
        error,
      });
    }
    return {
      rows,
      ignored,
      balances,
      format,
      period,
      meta,
      bank: adapter?.name ?? meta.bank,
    };
  }
  const delimiter = format === "CSV" ? "," : format === "TSV" ? "\t" : "|";
  let headers: string[] = [],
    offsets: number[] = [],
    pending: Row | undefined;
  for (let i = 0; i < lines.length; i++) {
    const start = i + 1,
      original = lines[i],
      s = original.trim();
    if (!s) continue;
    const label = s.match(/^(Bank|Currency|Date Format)\s*:\s*(.+)$/i);
    if (label) {
      const value = label[2].trim();
      if (label[1].toLowerCase() === "bank") meta.bank = value;
      else if (
        label[1].toLowerCase() === "currency" &&
        /^[A-Z]{3}$/i.test(value)
      )
        meta.currency = value.toUpperCase();
      else if (label[1].toLowerCase() === "date format") {
        const fmt = value
          .toUpperCase()
          .replace(/[^DMY]/g, "")
          .replace(/(.)\1+/g, "$1");
        if (!["DMY", "MDY", "YMD"].includes(fmt))
          throw Error("Unsupported date format header");
        meta.dateFormat = fmt as DateFormat;
      } else throw Error("Invalid currency header");
      ignored.push({ line: start, reason: "Statement metadata" });
      pending = undefined;
      continue;
    }
    if (
      /^(?:end of (?:the )?statement|\**\s*end of page \d+\s*\**|this is a computer[- ]generated statement\.?|statement (?:continues|continued)|continued on next page)$/i.test(
        s,
      )
    ) {
      ignored.push({ line: start, reason: "Page footer" });
      continue;
    }
    if (adapter && s.toLowerCase() === adapter.name.toLowerCase()) {
      ignored.push({ line: start, reason: "Bank heading" });
      continue;
    }
    const balance = s.match(/^(opening|closing)\s+balance\s*[:=]?\s+(.+)$/i);
    if (balance && !/description|narration/i.test(s)) {
      balances.push({
        kind: balance[1].toLowerCase(),
        raw: balance[2],
        line: start,
      });
      pending = undefined;
      continue;
    }
    if (
      /^(?:page\s+\d+(?:\s+(?:of|\/)\s*\d+)?|(?:account|bank) statement|statement period\b.*|account (?:number|no)\b.*)$/i.test(
        s,
      )
    ) {
      ignored.push({ line: start, reason: "Statement metadata" });
      continue;
    }
    if (format === "TEXT") {
      if (/^date\b/i.test(s) && /description|narration/i.test(s)) {
        ignored.push({ line: start, reason: "Column header" });
        continue;
      }
      if (
        !datePattern.test(s) &&
        !/^\d{1,2}[/-]\d{1,2}\b/.test(s) &&
        pending &&
        datePattern.test(pending.raw) &&
        (pending.raw.match(datePattern)?.[0] !== pending.raw.trim() ||
          /^\s/.test(original) ||
          /\d/.test(s)) &&
        (/^\s/.test(original) || !/\d[.,]\d{2}\b/.test(pending.raw)) &&
        !/^\d/.test(s)
      ) {
        pending.raw += " " + s;
        pending.lineEnd = start;
        continue;
      }
      pending = {
        fields: {},
        raw: s,
        lineStart: start,
        lineEnd: start,
        strategy: "TEXT",
      };
      rows.push(pending);
      continue;
    }
    let cells: string[] = [],
      raw = original,
      error = "";
    if (format === "FIXED") {
      const parts = [...original.trimEnd().matchAll(/\S(?:[^\s]|\s(?!\s))*/g)];
      if (parts.some((p) => column(p[0]) === "date"))
        offsets = parts.map((p) => p.index!);
      cells = offsets.map((n, j) => original.slice(n, offsets[j + 1]).trim());
      if (!cells[0] && pending && cells.length) {
        // A wrapped posting's figures may straddle nominal character boundaries.
        // Assign whole monetary tokens using the nearest financial column start.
        if (
          parts.length &&
          parts.every((p) => /^[-+(]?[\d,.]+[)-]?$/.test(p[0]))
        ) {
          const mapped = cells.map(() => "");
          for (const part of parts) {
            const choices = headers
              .map((key, j) => ({
                key,
                j,
                distance: Math.abs(offsets[j] - part.index!),
              }))
              .filter((v) =>
                ["debit", "credit", "amount", "balance"].includes(v.key),
              )
              .sort((a, b) => a.distance - b.distance);
            const first = choices[0];
            if (
              !first ||
              first.distance === choices[1]?.distance ||
              mapped[first.j]
            ) {
              pending.error = "Ambiguous monetary column alignment";
              break;
            }
            mapped[first.j] = part[0];
          }
          cells = mapped;
        }
        for (const [j, v] of cells.entries())
          if (v && headers[j])
            pending.fields[headers[j]] = [pending.fields[headers[j]], v]
              .filter(Boolean)
              .join(" ");
        pending.raw += "\n" + original;
        pending.lineEnd = start;
        continue;
      }
    } else {
      let value = "",
        quoted = false,
        closed = false;
      for (let j = 0; j < raw.length; j++) {
        const ch = raw[j];
        if (quoted && ch === '"' && raw[j + 1] === '"') {
          value += '"';
          j++;
        } else if (ch === '"' && (quoted || !value.trim())) {
          quoted = !quoted;
          closed = !quoted;
        } else if (ch === delimiter && !quoted) {
          cells.push(value.trim());
          value = "";
          closed = false;
        } else {
          if (closed && ch.trim()) error = "Unexpected text after quoted field";
          value += ch;
        }
        if (j === raw.length - 1 && quoted && i + 1 < lines.length)
          raw += "\n" + lines[++i];
      }
      if (quoted) error = "Unclosed quoted field";
      cells.push(value.trim());
    }
    const keys = cells.map(headerKey);
    if (
      keys.includes("date") &&
      keys.some((k) =>
        ["description", "amount", "debit", "credit", "balance"].includes(k),
      )
    ) {
      headers = keys;
      ignored.push({ line: start, reason: "Column header" });
      pending = undefined;
      continue;
    }
    const fields: Fields = {};
    for (const [j, key] of headers.entries())
      if (key) fields[key] = cells[j] ?? "";
    if (!headers.length || cells.length !== headers.length)
      error = "Missing header or unexpected column count";
    if (headers.some((h, j) => h && headers.indexOf(h) !== j))
      error = "Ambiguous duplicate column mapping";
    const marker = fields.description?.match(/^(opening|closing) balance$/i);
    if (
      !error &&
      marker &&
      fields.balance &&
      !fields.amount &&
      !fields.debit &&
      !fields.credit
    ) {
      balances.push({
        kind: marker[1].toLowerCase(),
        raw: fields.balance,
        line: start,
      });
      ignored.push({ line: start, reason: "Statement balance" });
      pending = undefined;
      continue;
    }
    pending = {
      fields,
      raw,
      lineStart: start,
      lineEnd: i + 1,
      strategy: format,
      error,
    };
    rows.push(pending);
  }
  return {
    rows,
    ignored,
    balances,
    format,
    period,
    meta,
    bank: adapter?.name ?? meta.bank,
  };
}
