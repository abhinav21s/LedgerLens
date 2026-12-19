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
function bankAdapter(heading) {
  const name = heading.trim().toLowerCase();
  return adapters.find((bank) => bank.name.toLowerCase() === name);
}

// packages/parser/src/normalize.ts
var months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
var datePattern = /\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.](?:\d{4}|\d{2})|\d{1,2}[- ](?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[- ](?:\d{4}|\d{2}))\b/i;
function isoDate(raw, format = "AUTO") {
  if (!raw || raw.match(datePattern)?.[0] !== raw) return null;
  const [a, b, c] = raw.split(/[ ./-]/);
  let year = Number(c), month = Number(b), day = Number(a);
  if (a.length === 4) {
    year = Number(a);
    day = Number(c);
  } else if (/[a-z]/i.test(b))
    month = months.indexOf(b.slice(0, 3).toLowerCase()) + 1;
  else if (format === "MDY" || format === "AUTO" && month > 12)
    [day, month] = [month, day];
  else if (format === "YMD" || format === "AUTO" && day <= 12 && month <= 12 && day !== month)
    return null;
  if (c.length === 2 && a.length !== 4) year += year >= 70 ? 1900 : 2e3;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day ? date.toISOString().slice(0, 10) : null;
}
var currencies = {
  "\u20B9": "INR",
  RS: "INR",
  "RS.": "INR",
  "\u20AC": "EUR",
  "\xA3": "GBP",
  "\xA5": "JPY",
  $: "USD"
};
var precision = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  JPY: 0,
  KWD: 3,
  BHD: 3,
  CAD: 2,
  AUD: 2,
  CHF: 2
};
var currencyPattern = /₹|€|£|¥|\$|\b(?:INR|USD|EUR|GBP|JPY|KWD|BHD|CAD|AUD|CHF|RS\.?)(?=\s|\d|$)/i;
function currencyOf(raw) {
  const code = raw.match(currencyPattern)?.[0].toUpperCase();
  return code ? currencies[code] ?? code : null;
}
function decimal(units2, scale) {
  const digits = (units2 < 0n ? -units2 : units2).toString().padStart(scale + 1, "0");
  return (units2 < 0n ? "-" : "") + (scale ? digits.slice(0, -scale) + "." + digits.slice(-scale) : digits);
}
function units(value) {
  return BigInt(value.replace(".", ""));
}
function money(raw, currency) {
  let s = raw.trim().replace(currencyPattern, "").trim();
  const scale = precision[currency ?? "INR"];
  if (scale === void 0 || !s || s.length > 80) return null;
  const negative = /^-|\)$|-$|\sDR$/i.test(s);
  s = s.replace(/\s+(?:CR|DR)$/i, "").trim();
  if (/^\(.*\)$/.test(s)) s = s.slice(1, -1);
  else s = s.replace(/^[-+]|-$/, "").trim();
  const commaDecimal = currency === "EUR" && s.includes(",") && !/\.\d{1,2}$/.test(s) || /,\d{1,2}$/.test(s);
  const parts = s.split(commaDecimal ? "," : ".");
  const integer = parts[0], fractional = parts[1] ?? "";
  const grouping = commaDecimal ? /^(?:\d+|\d{1,3}(?:\.\d{3})+)$/ : /^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})$/;
  if (parts.length > 2 || !grouping.test(integer) || parts.length === 2 && !/^\d+$/.test(fractional) || fractional.length > scale)
    return null;
  const n = BigInt(
    integer.replace(/[.,]/g, "") + fractional.padEnd(scale, "0")
  );
  return decimal(negative ? -n : n, scale);
}
function mask(s) {
  return s.replace(/[\w.+-]+@[\w.-]+/g, "*****@*****").replace(/\b\d(?:[ -]?\d){7,18}\b/g, (n) => "********" + n.slice(-4));
}

// packages/parser/src/input.ts
var formats = [
  "AUTO",
  "TEXT",
  "CSV",
  "TSV",
  "PIPE",
  "FIXED",
  "JSON"
];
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
var column = (s) => columns[s.toLowerCase().replace(/[^a-z]/g, "")] ?? "";
function records(input, requested, bank) {
  const lines = input.normalize("NFKC").replace(/\r\n?/g, "\n").split("\n");
  const rows = [], ignored = [];
  const balances = [];
  const meta = {};
  const preamble = lines.slice(0, 100).map((s) => s.trim());
  const namedBank = preamble.find((s) => /^bank\s*:/i.test(s))?.split(":").slice(1).join(":").trim();
  const adapter = bankAdapter(
    bank ?? namedBank ?? lines.slice(0, 100).find((s) => bankAdapter(s)) ?? ""
  );
  const aliases = new Map(
    Object.entries(adapter ?? {}).filter(([key]) => key !== "name").map(([key, name]) => [name.toLowerCase(), key])
  );
  const headerKey = (s) => aliases.get(s.toLowerCase()) ?? column(s);
  const periodLine = lines.slice(0, 100).find((s) => /^statement period\b/i.test(s.trim()));
  const periodDates = periodLine?.match(new RegExp(datePattern.source, "gi")) ?? [];
  const period = { start: periodDates[0], end: periodDates[1] };
  let format = requested;
  if (format === "AUTO") {
    const head = lines.slice(0, 100).find(
      (s) => /date/i.test(s) && /amount|debit|credit|balance|description|narration|particulars|remarks/i.test(
        s
      )
    ) ?? lines.find(
      (s) => s.trim() && !/^(?:opening|closing) balance|^page |statement/i.test(s)
    ) ?? "";
    format = /^[\s]*[[{]/.test(input) ? "JSON" : head.includes("	") ? "TSV" : head.includes("|") ? "PIPE" : head.includes(",") && (!datePattern.test(head) || /^\s*"?[\d./-]+"?\s*,/.test(head)) ? "CSV" : /date\s{2,}/i.test(head) ? "FIXED" : "TEXT";
  }
  if (format === "JSON") {
    let data;
    try {
      data = JSON.parse(input, (key, value, context) => {
        if (typeof value === "number" && ["amount", "debit", "credit", "balance"].includes(column(key)))
          return context?.source ?? value;
        return value;
      });
    } catch {
      throw Error("Invalid JSON statement");
    }
    const list = Array.isArray(data) ? data : data?.transactions;
    if (!Array.isArray(list))
      throw Error("Expected a JSON array or transactions array");
    const start = Array.isArray(data) ? input.indexOf("[") : input.search(/"transactions"\s*:\s*\[/);
    let pos = input.indexOf("[", start) + 1, line = input.slice(0, pos).split("\n").length;
    for (const item of list) {
      while (/[\s,]/.test(input[pos] ?? "!")) {
        if (input[pos++] === "\n") line++;
      }
      const begin = pos, first = line;
      let depth = 0, quoted = false;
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
      const raw = input.slice(begin, pos).trimEnd(), fields = {};
      let error = "";
      if (!item || typeof item !== "object" || Array.isArray(item))
        error = "Expected transaction object";
      else
        for (const [key, v] of Object.entries(item)) {
          if (typeof v === "number" && (!Number.isSafeInteger(v) || column(key) === "reference"))
            error = "Use quoted strings for precise monetary values and references";
          if (v != null && column(key)) fields[column(key)] = String(v);
        }
      rows.push({
        fields,
        raw,
        lineStart: first,
        lineEnd: first + raw.split("\n").length - 1,
        strategy: "JSON",
        error
      });
    }
    return {
      rows,
      ignored,
      balances,
      format,
      period,
      meta,
      bank: adapter?.name ?? meta.bank
    };
  }
  const delimiter = format === "CSV" ? "," : format === "TSV" ? "	" : "|";
  let headers = [], offsets = [], pending;
  for (let i = 0; i < lines.length; i++) {
    const start = i + 1, original = lines[i], s = original.trim();
    if (!s) continue;
    const label = s.match(/^(Bank|Currency|Date Format)\s*:\s*(.+)$/i);
    if (label) {
      const value = label[2].trim();
      if (label[1].toLowerCase() === "bank") meta.bank = value;
      else if (label[1].toLowerCase() === "currency" && /^[A-Z]{3}$/i.test(value))
        meta.currency = value.toUpperCase();
      else if (label[1].toLowerCase() === "date format") {
        const fmt = value.toUpperCase().replace(/[^DMY]/g, "").replace(/(.)\1+/g, "$1");
        if (!["DMY", "MDY", "YMD"].includes(fmt))
          throw Error("Unsupported date format header");
        meta.dateFormat = fmt;
      } else throw Error("Invalid currency header");
      ignored.push({ line: start, reason: "Statement metadata" });
      pending = void 0;
      continue;
    }
    if (/^(?:end of (?:the )?statement|\**\s*end of page \d+\s*\**|this is a computer[- ]generated statement\.?|statement (?:continues|continued)|continued on next page)$/i.test(
      s
    )) {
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
        line: start
      });
      pending = void 0;
      continue;
    }
    if (/^(?:page\s+\d+(?:\s+(?:of|\/)\s*\d+)?|(?:account|bank) statement|statement period\b.*|account (?:number|no)\b.*)$/i.test(
      s
    )) {
      ignored.push({ line: start, reason: "Statement metadata" });
      continue;
    }
    if (format === "TEXT") {
      if (/^date\b/i.test(s) && /description|narration/i.test(s)) {
        ignored.push({ line: start, reason: "Column header" });
        continue;
      }
      if (!datePattern.test(s) && !/^\d{1,2}[/-]\d{1,2}\b/.test(s) && pending && datePattern.test(pending.raw) && (pending.raw.match(datePattern)?.[0] !== pending.raw.trim() || /^\s/.test(original) || /\d/.test(s)) && (/^\s/.test(original) || !/\d[.,]\d{2}\b/.test(pending.raw)) && !/^\d/.test(s)) {
        pending.raw += " " + s;
        pending.lineEnd = start;
        continue;
      }
      pending = {
        fields: {},
        raw: s,
        lineStart: start,
        lineEnd: start,
        strategy: "TEXT"
      };
      rows.push(pending);
      continue;
    }
    let cells = [], raw = original, error = "";
    if (format === "FIXED") {
      const parts = [...original.trimEnd().matchAll(/\S(?:[^\s]|\s(?!\s))*/g)];
      if (parts.some((p) => column(p[0]) === "date"))
        offsets = parts.map((p) => p.index);
      cells = offsets.map((n, j) => original.slice(n, offsets[j + 1]).trim());
      if (!cells[0] && pending && cells.length) {
        if (parts.length && parts.every((p) => /^[-+(]?[\d,.]+[)-]?$/.test(p[0]))) {
          const mapped = cells.map(() => "");
          for (const part of parts) {
            const choices = headers.map((key, j) => ({
              key,
              j,
              distance: Math.abs(offsets[j] - part.index)
            })).filter(
              (v) => ["debit", "credit", "amount", "balance"].includes(v.key)
            ).sort((a, b) => a.distance - b.distance);
            const first = choices[0];
            if (!first || first.distance === choices[1]?.distance || mapped[first.j]) {
              pending.error = "Ambiguous monetary column alignment";
              break;
            }
            mapped[first.j] = part[0];
          }
          cells = mapped;
        }
        for (const [j, v] of cells.entries())
          if (v && headers[j])
            pending.fields[headers[j]] = [pending.fields[headers[j]], v].filter(Boolean).join(" ");
        pending.raw += "\n" + original;
        pending.lineEnd = start;
        continue;
      }
    } else {
      let value = "", quoted = false, closed = false;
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
    if (keys.includes("date") && keys.some(
      (k) => ["description", "amount", "debit", "credit", "balance"].includes(k)
    )) {
      headers = keys;
      ignored.push({ line: start, reason: "Column header" });
      pending = void 0;
      continue;
    }
    const fields = {};
    for (const [j, key] of headers.entries())
      if (key) fields[key] = cells[j] ?? "";
    if (!headers.length || cells.length !== headers.length)
      error = "Missing header or unexpected column count";
    if (headers.some((h, j) => h && headers.indexOf(h) !== j))
      error = "Ambiguous duplicate column mapping";
    const marker = fields.description?.match(/^(opening|closing) balance$/i);
    if (!error && marker && fields.balance && !fields.amount && !fields.debit && !fields.credit) {
      balances.push({
        kind: marker[1].toLowerCase(),
        raw: fields.balance,
        line: start
      });
      ignored.push({ line: start, reason: "Statement balance" });
      pending = void 0;
      continue;
    }
    pending = {
      fields,
      raw,
      lineStart: start,
      lineEnd: i + 1,
      strategy: format,
      error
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
    bank: adapter?.name ?? meta.bank
  };
}

// packages/parser/src/transaction.ts
var categories = [
  [/refund/i, "Refund"],
  [/swiggy/i, "Food and Dining", "Swiggy"],
  [/zomato/i, "Food and Dining", "Zomato"],
  [/amazon|amznin/i, "Shopping", "Amazon"],
  [/flipkart/i, "Shopping", "Flipkart"],
  [/uber/i, "Transportation", "Uber"],
  [/\bola\b/i, "Transportation", "Ola"],
  [/netflix/i, "Entertainment", "Netflix"],
  [/spotify/i, "Entertainment", "Spotify"],
  [/electricity|broadband/i, "Utilities"],
  [/salary/i, "Salary"],
  [/hospital|pharmac/i, "Healthcare"],
  [/college|tuition|course/i, "Education"],
  [/\brent\b/i, "Rent"],
  [/mutual fund|brokerage/i, "Investments"],
  [/insurance/i, "Insurance"],
  [/service charge|annual fee|bank charge/i, "Banking Charges"],
  [/\batm\b/i, "Cash Withdrawal"],
  [/irctc|airline/i, "Travel"],
  [/transfer|neft|imps|rtgs/i, "Transfer"]
];
var token = /(?<![\w/.,])(?:[-+(]\s*)?(?:(?:INR|USD|EUR|GBP|JPY|KWD|BHD|Rs\.?|₹|\$|€|£|¥)\s*)?[\d][\d.,]*(?:\)|-)?(?![\w/.,])/gi;
var indicator = /\b(?:dr|cr|debited|credited|debit|credit)\b/gi;
function textFields(raw) {
  const date = raw.match(datePattern)?.[0] ?? "";
  const rest = date ? raw.replace(date, " ") : raw;
  const values = [...rest.matchAll(token)].filter(
    (m) => !/\b(?:ref|utr|cheque|imps|rtgs|upi|neft)\s*[:#-]?\s*$/i.test(
      rest.slice(Math.max(0, m.index - 80), m.index)
    )
  );
  const balanceLabel = rest.match(/\b(?:balanceafter|balance|bal)\b\s*[:=]?/i);
  const amountTokens = balanceLabel ? values.filter((m) => m.index < balanceLabel.index) : values.slice(0, 1);
  const balanceTokens = balanceLabel ? values.filter((m) => m.index > balanceLabel.index) : values.slice(1);
  const flags = rest.match(indicator) ?? [];
  const segments = [];
  let offset = 0;
  for (const m of values) {
    segments.push(rest.slice(offset, m.index));
    offset = m.index + m[0].length;
  }
  segments.push(rest.slice(offset));
  const description = segments.join(" ");
  return {
    date,
    amount: amountTokens[0]?.[0] ?? "",
    balance: balanceTokens[0]?.[0] ?? "",
    type: flags.join(" "),
    description: description.replace(indicator, "").replace(/\b(?:balanceafter|balance|bal)\b\s*[:=]?/gi, "").replace(/\s+/g, " ").trim(),
    extra: amountTokens.length > 1 || balanceTokens.length > 1 ? "Additional monetary fields require column mapping" : ""
  };
}
function extract(row, options, defaultCurrency, f, inferredDate = null) {
  const warnings = [];
  if (f.extra) warnings.push(f.extra);
  const populated = (v) => v && !/^[-–—]$/.test(v);
  let debit = populated(f.debit), credit = populated(f.credit);
  const declared = f.currency || defaultCurrency;
  if (debit && credit) {
    const d = money(f.debit, declared), c = money(f.credit, declared);
    if (d !== null && /^0(?:\.0+)?$/.test(d) && c !== null && !/^0(?:\.0+)?$/.test(c))
      debit = false;
    else if (c !== null && /^0(?:\.0+)?$/.test(c) && d !== null && !/^0(?:\.0+)?$/.test(d))
      credit = false;
  }
  const rawAmount = (debit ? f.debit : credit ? f.credit : f.amount) ?? "";
  const indicated = (value) => {
    const detected = currencyOf(value);
    return /\$/.test(value) && declared && ["USD", "CAD", "AUD"].includes(declared.toUpperCase()) ? declared.toUpperCase() : detected;
  };
  const currency = (f.currency || indicated(rawAmount) || indicated(f.balance ?? "") || defaultCurrency)?.toUpperCase() ?? null;
  if (new Set(
    [
      indicated(rawAmount),
      indicated(f.balance ?? ""),
      f.currency?.toUpperCase()
    ].filter(Boolean)
  ).size > 1)
    warnings.push("Conflicting currency indicators");
  if (currency && !Object.hasOwn(precision, currency))
    warnings.push("Unsupported currency");
  if (/\$|¥/.test(rawAmount) && !f.currency && !options.currency)
    warnings.push("Confirm currency symbol");
  let amount = money(rawAmount, currency);
  if (warnings.includes("Conflicting currency indicators") || debit && credit)
    amount = null;
  const balance = f.balance ? money(f.balance, currency) : null;
  const date = inferredDate ?? isoDate(f.date, options.dateFormat), valueDate = isoDate(f.valueDate, options.dateFormat);
  const description = f.description ?? "";
  if (!date) warnings.push("Missing, invalid or ambiguous transaction date");
  if (f.valueDate && !valueDate)
    warnings.push("Invalid or ambiguous value date");
  if (amount === null) warnings.push("Missing or invalid amount");
  if (f.balance && balance === null) warnings.push("Invalid balance");
  if (!description) warnings.push("Missing description");
  let type = "UNKNOWN", detectionMethod = "UNKNOWN";
  const flags = [f.type, rawAmount].join(" ");
  const dr = /\b(?:dr|debit|debited|withdrawal)\b/i.test(flags), cr = /\b(?:cr|credit|credited|deposit)\b/i.test(flags);
  const signedDebit = amount?.startsWith("-");
  if (debit && credit || dr && cr || debit && cr || credit && (dr || signedDebit) || cr && signedDebit)
    warnings.push("Conflicting direction indicators");
  else if (debit || credit) {
    type = debit ? "DEBIT" : "CREDIT";
    detectionMethod = "COLUMN";
  } else if (dr || cr) {
    type = dr ? "DEBIT" : "CREDIT";
    detectionMethod = "INDICATOR";
  } else if (signedDebit || /^\+/.test(rawAmount)) {
    type = signedDebit ? "DEBIT" : "CREDIT";
    detectionMethod = "SIGN";
  }
  amount = amount?.replace(/^-/, "") ?? null;
  const rule = categories.find(([pattern]) => pattern.test(description));
  const merchant = options.merchantMappings && Object.hasOwn(options.merchantMappings, description) ? options.merchantMappings[description] : rule?.[2] ?? null;
  const category = options.enableCategorization === false ? "Uncategorized" : options.categoryOverrides && Object.hasOwn(options.categoryOverrides, merchant ?? description) ? options.categoryOverrides[merchant ?? description] : rule?.[1] ?? "Uncategorized";
  const paymentMethod = description.match(/\b(UPI|NEFT|RTGS|IMPS|ATM|POS|CHEQUE|CASH|NACH|ECS|CARD)\b/i)?.[0].toUpperCase() ?? (/international transfer/i.test(description) ? "INTERNATIONAL_TRANSFER" : /transfer/i.test(description) ? "BANK_TRANSFER" : "UNKNOWN");
  const referenceId = f.reference || description.match(
    /\b(?:UTR|REF(?:ERENCE)?|UPI|NEFT|IMPS|RTGS|CHEQUE|MERCHANT REF|GATEWAY REF)[/:# -]+([A-Z0-9-]*\d[A-Z0-9-]{3,})\b/i
  )?.[1] || null;
  return {
    id: "txn-" + row.lineStart + "-" + row.lineEnd,
    originalDate: f.date || null,
    transactionDate: date,
    valueDate,
    description,
    originalDescription: description,
    originalAmount: rawAmount,
    originalBalance: f.balance || null,
    merchant,
    category,
    categoryConfidence: category === "Uncategorized" ? "UNKNOWN" : "RULE_MATCH",
    paymentMethod,
    referenceId,
    account: f.account || null,
    amount,
    balance,
    currency,
    type,
    detectionMethod,
    duplicateStatus: "UNIQUE",
    duplicateGroup: null,
    confidence: { score: 0, level: "VERY_LOW", reasons: [] },
    validation: {
      isValid: false,
      balanceVerified: null,
      requiresReview: false,
      warnings
    },
    source: {
      lineStart: row.lineStart,
      lineEnd: row.lineEnd,
      strategy: row.strategy,
      originalRecord: row.raw
    }
  };
}
function keyword(t) {
  if (t.type !== "UNKNOWN" || t.validation.warnings.includes("Conflicting direction indicators"))
    return;
  const debit = /\b(?:paid|purchase|withdrawal|debited)\b/i.test(t.description);
  const credit = /\b(?:received|salary|refund|deposit)\b/i.test(t.description);
  if (debit !== credit) {
    t.type = debit ? "DEBIT" : "CREDIT";
    t.detectionMethod = "KEYWORD";
  }
}
function score(t, minimum = 75, weights = {}) {
  const w = {
    date: 20,
    amount: 25,
    direction: 20,
    description: 10,
    structure: 10,
    balance: 15,
    ...weights
  };
  const checks = [
    [!!t.transactionDate, w.date, "Valid transaction date"],
    [t.amount !== null, w.amount, "Valid amount"],
    [
      t.type !== "UNKNOWN",
      t.detectionMethod === "KEYWORD" ? w.direction / 2 : w.direction,
      "Direction from " + t.detectionMethod
    ],
    [!!t.description, w.description, "Description present"],
    [!!t.originalDate && !!t.amount, w.structure, "Recognized structure"],
    [
      t.validation.balanceVerified === true,
      w.balance,
      "Running balance verified"
    ]
  ];
  const earned = checks.filter(([ok]) => ok);
  const score2 = Math.round(
    100 * earned.reduce((v, [, w2]) => v + w2, 0) / (Object.values(w).reduce((a, b) => a + b, 0) - (t.validation.balanceVerified === null ? w.balance : 0))
  );
  if (t.type === "UNKNOWN") t.validation.warnings.push("Unknown direction");
  t.validation.isValid = !t.validation.warnings.length;
  t.validation.requiresReview = !t.validation.isValid || score2 < minimum || t.duplicateStatus !== "UNIQUE";
  t.confidence = {
    score: score2,
    level: score2 >= 90 ? "HIGH" : score2 >= 75 ? "MEDIUM" : score2 >= 50 ? "LOW" : "VERY_LOW",
    reasons: [
      ...earned.map(([, , reason]) => reason),
      ...t.validation.balanceVerified === null ? ["Balance check unavailable"] : [],
      ...t.validation.warnings
    ]
  };
}

// packages/parser/src/statistics.ts
function spendingStats(list, currency, options) {
  const scale = precision[currency] ?? 2, fmt = (n) => decimal(n, scale);
  const category = /* @__PURE__ */ new Map(), merchant = /* @__PURE__ */ new Map();
  const daily = /* @__PURE__ */ new Map(), weekly = /* @__PURE__ */ new Map(), monthly = /* @__PURE__ */ new Map(), yearly = /* @__PURE__ */ new Map();
  const add = (map, key, n) => {
    const b = map.get(key) ?? { sum: 0n, count: 0 };
    b.sum += n;
    b.count++;
    map.set(key, b);
  };
  const rounded = (n, count2) => (n + count2 / 2n) / count2;
  let maxCredit = null, maxDebit = null, total = 0n, spend = 0n, count = 0;
  for (const t of list) {
    if (options.fromDate && (!t.transactionDate || t.transactionDate < options.fromDate) || options.toDate && (!t.transactionDate || t.transactionDate > options.toDate))
      continue;
    if (t.amount === null || t.type === "UNKNOWN") continue;
    const n = units(t.amount);
    total += n;
    count++;
    if (t.type === "CREDIT") {
      maxCredit = maxCredit === null || n > maxCredit ? n : maxCredit;
      continue;
    }
    maxDebit = maxDebit === null || n > maxDebit ? n : maxDebit;
    spend += n;
    add(category, t.category, n);
    add(merchant, t.merchant ?? t.description, n);
    if (t.transactionDate) {
      const d = t.transactionDate, day = new Date(d);
      day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
      add(daily, d, n);
      add(weekly, day.toISOString().slice(0, 10), n);
      add(monthly, d.slice(0, 7), n);
      add(yearly, d.slice(0, 4), n);
    }
  }
  const stats = (map) => Array.from(map, ([name, b]) => ({
    name,
    count: b.count,
    total: fmt(b.sum),
    average: fmt(rounded(b.sum, BigInt(b.count))),
    percentage: spend ? decimal(rounded(b.sum * 10000n, spend), 2) : "0.00"
  }));
  const ranked = (m, byCount = false) => [...m].reduce(
    (best, v) => !best || (byCount ? v[1].count > best[1].count : v[1].sum > best[1].sum) ? v : best,
    null
  )?.[0] ?? null;
  const periods = (m) => Object.fromEntries([...m].map(([k, v]) => [k, fmt(v.sum)]));
  const changes = Object.fromEntries(
    [...monthly].map(([month, b]) => {
      const date = /* @__PURE__ */ new Date(month + "-01");
      date.setUTCMonth(date.getUTCMonth() - 1);
      const prior = monthly.get(date.toISOString().slice(0, 7));
      return [month, prior ? fmt(b.sum - prior.sum) : null];
    })
  );
  return {
    fromDate: options.fromDate ?? null,
    toDate: options.toDate ?? null,
    highestCredit: maxCredit === null ? null : fmt(maxCredit),
    highestDebit: maxDebit === null ? null : fmt(maxDebit),
    averageAmount: count ? fmt(rounded(total, BigInt(count))) : null,
    category: stats(category),
    merchant: stats(merchant),
    largestExpenseCategory: ranked(category),
    highestValueMerchant: ranked(merchant),
    mostFrequentMerchant: ranked(merchant, true),
    uncategorized: fmt(category.get("Uncategorized")?.sum ?? 0n),
    daily: periods(daily),
    weekly: periods(weekly),
    monthly: periods(monthly),
    yearly: periods(yearly),
    monthOverMonthChange: changes
  };
}

// packages/parser/src/analysis.ts
function analyze(transactions, bounds, incomplete, options) {
  const groups = /* @__PURE__ */ new Map();
  for (const t of transactions) {
    const key = t.currency ?? "";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  for (const key of bounds.keys()) if (!groups.has(key)) groups.set(key, []);
  const summaries = [], discrepancies = [], duplicates = [], anomalies = [], recurringPayments = [];
  let verified = 0, mismatched = false, complete = groups.size > 0;
  for (const [currency, list] of groups) {
    const scale = precision[currency] ?? 2, fmt = (n) => decimal(n, scale);
    const { opening, closing } = bounds.get(currency) ?? {};
    let up = false, down = false;
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1].transactionDate, b = list[i].transactionDate;
      if (a && b) {
        if (a < b) up = true;
        if (a > b) down = true;
      }
    }
    const fitsOpening = (t) => !!t && opening !== void 0 && t.balance !== null && t.amount !== null && t.type !== "UNKNOWN" && units(opening) + (t.type === "CREDIT" ? 1n : -1n) * units(t.amount) === units(t.balance);
    const firstFits = fitsOpening(list[0]), lastFits = fitsOpening(list.at(-1));
    const ordered = !!options.order || !(up && down) && (up || down || list.length === 1 || firstFits !== lastFits);
    const seq = options.order === "DESC" || !options.order && !up && (down || lastFits && !firstFits) ? [...list].reverse() : list;
    let previous = opening, credits = 0n, debits = 0n, unresolved = 0, duplicateDebits = 0n, duplicateCredits = 0n;
    const exact = /* @__PURE__ */ new Map(), recent = /* @__PURE__ */ new Map(), merchants = /* @__PURE__ */ new Map();
    const breakdown = {
      category: /* @__PURE__ */ new Map(),
      merchant: /* @__PURE__ */ new Map(),
      month: /* @__PURE__ */ new Map()
    };
    let historyDebits = 0n, historyCount = 0;
    const recentWithdrawals = /* @__PURE__ */ new Map();
    for (const t of seq) {
      const amount = t.amount === null ? null : units(t.amount);
      if (options.enableReconciliation !== false && ordered && previous !== void 0 && t.balance !== null && amount !== null) {
        const delta = units(t.balance) - units(previous);
        if (t.type === "UNKNOWN" && amount !== 0n && (delta === amount || delta === -amount) && !t.validation.warnings.includes("Conflicting direction indicators")) {
          t.type = delta > 0n ? "CREDIT" : "DEBIT";
          t.detectionMethod = "BALANCE_DIFFERENCE";
        }
        keyword(t);
        if (t.type !== "UNKNOWN") {
          const expected2 = units(previous) + (t.type === "CREDIT" ? amount : -amount);
          t.validation.balanceVerified = expected2 === units(t.balance);
          if (t.validation.balanceVerified) verified++;
          else {
            mismatched = true;
            t.validation.warnings.push("Running balance mismatch");
            discrepancies.push({
              id: t.id,
              status: "MISMATCH",
              expectedBalance: fmt(expected2),
              actualBalance: t.balance,
              difference: fmt(units(t.balance) - expected2)
            });
          }
        }
      }
      previous = t.balance ?? void 0;
      keyword(t);
      const identity = t.merchant ?? t.description.toLowerCase().replace(/\s+/g, " ").trim();
      const key = JSON.stringify([
        t.account,
        identity,
        t.paymentMethod,
        t.amount,
        t.type
      ]);
      if (options.detectDuplicates !== false && amount !== null && (t.transactionDate || t.referenceId && t.originalDate)) {
        const fingerprint = JSON.stringify([
          key,
          t.referenceId,
          t.transactionDate ?? t.originalDate,
          t.balance,
          t.originalDescription
        ]);
        const prior = exact.get(fingerprint), other = recent.get(key);
        const nearby = other && t.transactionDate && other.transactionDate && !(other.referenceId && t.referenceId && other.referenceId !== t.referenceId) && Math.abs(
          Date.parse(t.transactionDate) - Date.parse(other.transactionDate)
        ) <= 3 * 864e5;
        if (prior || nearby) {
          const first = prior ?? other;
          const certain = !!prior && !!(t.referenceId || t.balance);
          t.duplicateStatus = certain ? "EXACT_DUPLICATE" : "POSSIBLE_DUPLICATE";
          t.duplicateGroup = first.duplicateGroup ?? first.id;
          first.duplicateGroup = t.duplicateGroup;
          first.validation.requiresReview = true;
          duplicates.push({
            id: t.id,
            matchedId: first.id,
            group: t.duplicateGroup,
            status: t.duplicateStatus,
            reason: certain ? "Matching date, amount, direction, details and reference or balance" : "Similar payment within three days"
          });
          if (certain && t.type === "DEBIT") duplicateDebits += amount;
          if (certain && t.type === "CREDIT") duplicateCredits += amount;
        }
        if (!prior) exact.set(fingerprint, t);
        recent.set(key, t);
      }
      if (t.type === "UNKNOWN" || amount === null) unresolved++;
      else if (t.type === "CREDIT") credits += amount;
      else {
        debits += amount;
        for (const [map, k] of [
          [breakdown.category, t.category],
          [breakdown.merchant, identity],
          [breakdown.month, t.transactionDate?.slice(0, 7) ?? "Undated"]
        ])
          map.set(k, (map.get(k) ?? 0n) + amount);
      }
      if (amount !== null && t.transactionDate && options.enableRecurringDetection !== false) {
        const k = JSON.stringify([t.account, identity, t.type]);
        if (!merchants.has(k)) merchants.set(k, []);
        merchants.get(k).push(t);
      }
      score(t, options.minimumConfidence, options.confidenceWeights);
      if (t.type === "DEBIT" && amount !== null) {
        if (options.enableAnomalyDetection !== false && ordered && historyCount >= 5 && historyDebits > 0n && amount * BigInt(historyCount) > historyDebits * BigInt(options.largeAmountMultiplier ?? 5))
          anomalies.push({
            id: t.id,
            reason: "Debit exceeds configured multiple of prior mean"
          });
        if (options.enableAnomalyDetection !== false && t.paymentMethod === "ATM" && t.transactionDate) {
          const day = Date.parse(t.transactionDate) / 864e5, key2 = t.account ?? "";
          const prior = recentWithdrawals.get(key2);
          if (prior && Math.abs(day - prior.day) <= 1)
            anomalies.push({
              id: t.id,
              reason: "Multiple cash withdrawals within one day"
            });
          recentWithdrawals.set(key2, { id: t.id, day });
        }
        historyDebits += amount;
        historyCount++;
      }
      if (options.enableAnomalyDetection !== false && (t.validation.balanceVerified === false || t.duplicateStatus !== "UNIQUE"))
        anomalies.push({
          id: t.id,
          reason: t.validation.balanceVerified === false ? "Unexpected balance change" : "Repeated similar payment"
        });
    }
    for (const history of merchants.values()) {
      if (history.length < 3) continue;
      history.sort(
        (a, b) => a.transactionDate.localeCompare(b.transactionDate)
      );
      let run = 1, lastFrequency = "";
      for (let i = 1; i < history.length; i++) {
        const a = history[i - 1], b = history[i], days = (Date.parse(b.transactionDate) - Date.parse(a.transactionDate)) / 864e5;
        const frequency = days >= 5 && days <= 9 ? "WEEKLY" : days >= 26 && days <= 35 ? "MONTHLY" : days >= 85 && days <= 96 ? "QUARTERLY" : days >= 355 && days <= 375 ? "ANNUAL" : "";
        const diff = units(b.amount) - units(a.amount);
        if (options.enableAnomalyDetection !== false && run >= 3 && frequency === lastFrequency && diff * 100n > units(a.amount) * 10n)
          anomalies.push({
            id: b.id,
            reason: "Recurring payment increased more than ten percent"
          });
        if (frequency && diff * 100n <= units(a.amount) * 10n && -diff * 100n <= units(a.amount) * 10n)
          run = frequency === lastFrequency ? run + 1 : 2;
        else run = 1;
        if (run === 3)
          recurringPayments.push({
            merchant: b.merchant ?? b.description,
            currency,
            amount: b.amount,
            frequency,
            occurrences: run,
            classification: "POSSIBLE_RECURRING_PAYMENT"
          });
        if (run > 3)
          recurringPayments[recurringPayments.length - 1].occurrences = run;
        lastFrequency = frequency;
      }
    }
    const expected = opening === void 0 ? null : units(opening) + credits - debits;
    const difference = expected !== null && closing !== void 0 ? units(closing) - expected : null;
    if (options.enableReconciliation !== false && difference !== null && difference !== 0n) {
      mismatched = true;
      discrepancies.push({
        id: "closing-" + currency,
        status: "MISMATCH",
        expectedBalance: fmt(expected),
        actualBalance: closing,
        difference: fmt(difference)
      });
    }
    const review = list.filter((t) => t.validation.requiresReview).length;
    complete &&= difference === 0n && list.length > 0 && !unresolved && !incomplete && list.every((t) => t.validation.isValid && !t.duplicateGroup);
    const serialize = (map) => Object.fromEntries([...map].map(([k, v]) => [k, fmt(v)]));
    summaries.push({
      currency: currency || null,
      totalTransactions: list.length,
      totalCredits: fmt(credits),
      totalDebits: fmt(debits),
      netCashFlow: fmt(credits - debits),
      openingBalance: opening ?? null,
      closingBalance: closing ?? null,
      expectedClosingBalance: expected === null ? null : fmt(expected),
      requiresReview: review,
      unresolved,
      validTransactions: list.filter((t) => t.validation.isValid).length,
      duplicateCount: list.filter((t) => t.duplicateStatus !== "UNIQUE").length,
      statistics: spendingStats(list, currency, options),
      exactDuplicateDebits: fmt(duplicateDebits),
      exactDuplicateCredits: fmt(duplicateCredits),
      expensesByCategory: serialize(breakdown.category),
      expensesByMerchant: serialize(breakdown.merchant),
      expensesByMonth: serialize(breakdown.month)
    });
  }
  const status = options.enableReconciliation === false ? "INSUFFICIENT_DATA" : mismatched ? "MISMATCH" : complete ? "RECONCILED" : verified || summaries.some(
    (s) => s.expectedClosingBalance !== null && s.closingBalance !== null
  ) ? "PARTIALLY_RECONCILED" : "INSUFFICIENT_DATA";
  return {
    summaries,
    reconciliation: {
      status,
      verified,
      total: transactions.length,
      discrepancies
    },
    duplicates,
    anomalies,
    recurringPayments
  };
}

// packages/parser/src/index.ts
var engineVersion = "2.0.0";
var maxInput = 16 * 1024 * 1024;
var bankNames = adapters.map((b) => b.name);
function validate(o) {
  const switches = [
    "detectDuplicates",
    "enableCategorization",
    "enableReconciliation",
    "enableRecurringDetection",
    "enableAnomalyDetection",
    "maskSensitiveData",
    "strictMode"
  ];
  const known = [
    ...switches,
    "currency",
    "dateFormat",
    "inputFormat",
    "order",
    "bank",
    "minimumConfidence",
    "merchantMappings",
    "categoryOverrides",
    "fromDate",
    "toDate",
    "confidenceWeights",
    "largeAmountMultiplier"
  ];
  if (!o || typeof o !== "object" || Array.isArray(o) || Object.keys(o).some((k) => !known.includes(k)))
    throw Error("Unknown parser configuration");
  for (const [k, v] of Object.entries(o)) {
    if (switches.includes(k) && typeof v !== "boolean")
      throw Error("Invalid boolean option");
    if (["merchantMappings", "categoryOverrides"].includes(k) && (!v || typeof v !== "object" || Array.isArray(v) || Object.values(v).some((x) => typeof x !== "string")))
      throw Error("Invalid mapping");
  }
  if (o.confidenceWeights !== void 0 && (!o.confidenceWeights || typeof o.confidenceWeights !== "object" || Array.isArray(o.confidenceWeights) || Object.entries(o.confidenceWeights).some(
    ([k, v]) => ![
      "date",
      "amount",
      "direction",
      "description",
      "structure",
      "balance"
    ].includes(k) || !Number.isFinite(v) || v <= 0 || v > 100
  )))
    throw Error("Invalid confidence weights");
  if ([o.fromDate, o.toDate].some(
    (d) => d !== void 0 && (!d || typeof d !== "string" || isoDate(d) !== d)
  ) || o.fromDate && o.toDate && o.fromDate > o.toDate)
    throw Error("Invalid analytics date range");
  if (o.largeAmountMultiplier !== void 0 && (!Number.isSafeInteger(o.largeAmountMultiplier) || o.largeAmountMultiplier < 2))
    throw Error("Invalid anomaly threshold");
  if (o.currency !== void 0 && !Object.hasOwn(precision, o.currency) || o.dateFormat !== void 0 && !["AUTO", "DMY", "MDY", "YMD"].includes(o.dateFormat) || o.inputFormat !== void 0 && !formats.includes(o.inputFormat) || o.order !== void 0 && !["ASC", "DESC"].includes(o.order) || o.minimumConfidence !== void 0 && (!Number.isFinite(o.minimumConfidence) || o.minimumConfidence < 0 || o.minimumConfidence > 100) || o.bank !== void 0 && !bankNames.includes(o.bank))
    throw Error("Invalid parser option value");
}
function parseStatement(input, options = {}) {
  validate(options);
  if (typeof input !== "string" || !input.trim())
    throw Error("Empty statement");
  if (input.length > maxInput || input.split(/\r?\n/).some((s) => s.length > 65536) && !/^\s*[\[{]/.test(input))
    throw Error("Statement or line exceeds input limit");
  if (/\0/.test(input) || /^(?:%PDF-|PK\x03\x04|<OFX>)/i.test(input))
    throw Error("Unsupported binary or statement format");
  const data = records(input, options.inputFormat ?? "AUTO", options.bank);
  if (!options.currency && data.meta.currency && Object.hasOwn(precision, data.meta.currency))
    options = { ...options, currency: data.meta.currency };
  if (!options.dateFormat || options.dateFormat === "AUTO") {
    const hints = /* @__PURE__ */ new Set();
    const observe = (date) => {
      if (!date || !/^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}$/.test(date) || !isoDate(date))
        return;
      const [a, b] = date.split(/[-/.]/).map(Number);
      if (a > 12) hints.add("DMY");
      else if (b > 12) hints.add("MDY");
    };
    observe(data.period.start);
    observe(data.period.end);
    for (const row of data.rows)
      observe(
        row.fields.date ?? (row.strategy === "TEXT" ? row.raw.match(datePattern)?.[0] : void 0)
      );
    options = {
      ...options,
      dateFormat: data.meta.dateFormat ?? (hints.size === 1 ? [...hints][0] : void 0) ?? (data.bank === "State Bank of India" && data.format === "FIXED" ? "DMY" : "AUTO")
    };
  }
  const rejectedRecords = [];
  const warnings = [], transactions = [];
  const codes = new Set(
    data.balances.map((b) => currencyOf(b.raw)).filter(Boolean)
  );
  const currency = options.currency ?? data.meta.currency ?? (codes.size === 1 ? [...codes][0] : null) ?? null;
  const bounds = /* @__PURE__ */ new Map();
  const bank = data.bank ?? null;
  const periodStart = isoDate(data.period.start, options.dateFormat), periodEnd = isoDate(data.period.end, options.dateFormat);
  const singleYear = periodStart && periodEnd && periodStart <= periodEnd && periodStart.slice(0, 4) === periodEnd.slice(0, 4) ? periodStart.slice(0, 4) : null;
  for (const b of data.balances) {
    const cur = currencyOf(b.raw) ?? currency, value = money(b.raw, cur);
    const bound = bounds.get(cur ?? "") ?? {}, kind = b.kind;
    if (value === null || bound[kind] !== void 0) {
      warnings.push(
        "Invalid or repeated " + kind + " balance at line " + b.line
      );
      continue;
    }
    bound[kind] = value;
    bounds.set(cur ?? "", bound);
  }
  for (const row of data.rows) {
    let fields = row.strategy === "TEXT" ? textFields(row.raw) : row.fields;
    const shortDate = row.strategy === "TEXT" && !fields.date ? row.raw.match(/^\d{1,2}[/-]\d{1,2}(?=\s)/)?.[0] : fields.date;
    let inferredDate = null;
    if (shortDate && /^\d{1,2}[/-]\d{1,2}$/.test(shortDate)) {
      if (row.strategy === "TEXT")
        fields = {
          ...textFields(row.raw.slice(shortDate.length)),
          date: shortDate
        };
      if (singleYear) {
        const candidate = isoDate(
          shortDate + "/" + singleYear,
          options.dateFormat
        );
        if (candidate && candidate >= periodStart && candidate <= periodEnd)
          inferredDate = candidate;
      }
    }
    const t = extract(row, options, currency, fields, inferredDate);
    if (row.error || !t.originalDate && !t.amount) {
      rejectedRecords.push({
        lineStart: row.lineStart,
        lineEnd: row.lineEnd,
        originalRecord: row.raw,
        code: "INVALID_RECORD",
        description: row.error || "No recognizable transaction fields",
        suggestion: "Supply a labelled date and amount column"
      });
      continue;
    }
    t.id = "txn-" + (transactions.length + 1);
    transactions.push(t);
  }
  if (new Set(transactions.map((t) => t.account).filter(Boolean)).size > 1)
    throw Error(
      "Multiple accounts detected. Supply each statement separately."
    );
  const analysis = analyze(
    transactions,
    bounds,
    !!(rejectedRecords.length || warnings.length),
    options
  );
  const dates = transactions.flatMap((t) => t.transactionDate ? [t.transactionDate] : []).sort();
  const result = {
    version: engineVersion,
    engine: "LedgerLens",
    engineVersion,
    parsingStrategy: data.format,
    transactionCount: transactions.length,
    metadata: {
      bank,
      currency: analysis.summaries.length === 1 ? analysis.summaries[0].currency : null,
      format: data.format,
      statementStart: periodStart ?? dates[0] ?? null,
      statementEnd: periodEnd ?? dates.at(-1) ?? null
    },
    transactions,
    ...analysis,
    reviewRecords: transactions.filter((t) => t.validation.requiresReview).map((t) => ({
      transactionId: t.id,
      lineStart: t.source.lineStart,
      lineEnd: t.source.lineEnd,
      code: "REVIEW_REQUIRED",
      description: t.validation.warnings.join(", ") || "Review duplicate or confidence indicators",
      suggestion: "Confirm the flagged fields against the original record"
    })),
    rejectedRecords,
    ignoredLines: data.ignored,
    warnings
  };
  if (options.strictMode && (warnings.length || rejectedRecords.length || transactions.some((t) => t.validation.requiresReview)))
    throw Error("Statement requires review in strict mode");
  if (options.maskSensitiveData) {
    for (const t of transactions) {
      t.description = mask(t.description);
      t.originalDescription = mask(t.originalDescription);
      t.source.originalRecord = mask(t.source.originalRecord);
      if (t.account) t.account = "********" + t.account.slice(-4);
      if (t.referenceId) t.referenceId = "********" + t.referenceId.slice(-4);
      if (t.merchant) t.merchant = mask(t.merchant);
    }
    for (const r of rejectedRecords) r.originalRecord = mask(r.originalRecord);
    for (const r of analysis.recurringPayments) r.merchant = mask(r.merchant);
    for (const s of analysis.summaries) {
      const masked = /* @__PURE__ */ Object.create(null);
      for (const [key, value] of Object.entries(s.expensesByMerchant)) {
        const k = mask(key);
        masked[k] = decimalSum(masked[k], value, s.currency);
      }
      s.expensesByMerchant = masked;
      for (const m of s.statistics.merchant) m.name = mask(m.name);
      if (s.statistics.highestValueMerchant)
        s.statistics.highestValueMerchant = mask(
          s.statistics.highestValueMerchant
        );
      if (s.statistics.mostFrequentMerchant)
        s.statistics.mostFrequentMerchant = mask(
          s.statistics.mostFrequentMerchant
        );
    }
  }
  return result;
}
function decimalSum(a, b, currency) {
  return decimal(units(a ?? "0") + units(b), precision[currency ?? "INR"] ?? 2);
}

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
    if (size > (true ? 16 : 256) * 1024 * 1024)
      throw Error("Input exceeds size limit");
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  const result = true ? parseStatement(raw, {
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
