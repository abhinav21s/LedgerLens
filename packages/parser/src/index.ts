import { formats, records } from "./input";
import {
  currencyOf,
  datePattern,
  isoDate,
  mask,
  money,
  precision,
} from "./normalize";
import { extract, Options, textFields } from "./transaction";
import { analyze } from "./analysis";
export type { Options as ParserOptions, Transaction } from "./transaction";
export { isoDate, money } from "./normalize";
const engineVersion = "2.0.0";
export const maxInput = 16 * 1024 * 1024;
import { adapters } from "./banks";
const bankNames = adapters.map((b) => b.name);
function validate(o: Options) {
  const switches = [
    "detectDuplicates",
    "enableCategorization",
    "enableReconciliation",
    "enableRecurringDetection",
    "enableAnomalyDetection",
    "maskSensitiveData",
    "strictMode",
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
    "largeAmountMultiplier",
  ];
  if (
    !o ||
    typeof o !== "object" ||
    Array.isArray(o) ||
    Object.keys(o).some((k) => !known.includes(k))
  )
    throw Error("Unknown parser configuration");
  for (const [k, v] of Object.entries(o)) {
    if (switches.includes(k) && typeof v !== "boolean")
      throw Error("Invalid boolean option");
    if (
      ["merchantMappings", "categoryOverrides"].includes(k) &&
      (!v ||
        typeof v !== "object" ||
        Array.isArray(v) ||
        Object.values(v).some((x) => typeof x !== "string"))
    )
      throw Error("Invalid mapping");
  }
  if (
    o.confidenceWeights !== undefined &&
    (!o.confidenceWeights ||
      typeof o.confidenceWeights !== "object" ||
      Array.isArray(o.confidenceWeights) ||
      Object.entries(o.confidenceWeights).some(
        ([k, v]) =>
          ![
            "date",
            "amount",
            "direction",
            "description",
            "structure",
            "balance",
          ].includes(k) ||
          !Number.isFinite(v) ||
          v <= 0 ||
          v > 100,
      ))
  )
    throw Error("Invalid confidence weights");
  if (
    [o.fromDate, o.toDate].some(
      (d) =>
        d !== undefined && (!d || typeof d !== "string" || isoDate(d) !== d),
    ) ||
    (o.fromDate && o.toDate && o.fromDate > o.toDate)
  )
    throw Error("Invalid analytics date range");
  if (
    o.largeAmountMultiplier !== undefined &&
    (!Number.isSafeInteger(o.largeAmountMultiplier) ||
      o.largeAmountMultiplier < 2)
  )
    throw Error("Invalid anomaly threshold");
  if (
    (o.currency !== undefined && !Object.hasOwn(precision, o.currency)) ||
    (o.dateFormat !== undefined &&
      !["AUTO", "DMY", "MDY", "YMD"].includes(o.dateFormat)) ||
    (o.inputFormat !== undefined && !formats.includes(o.inputFormat)) ||
    (o.order !== undefined && !["ASC", "DESC"].includes(o.order)) ||
    (o.minimumConfidence !== undefined &&
      (!Number.isFinite(o.minimumConfidence) ||
        o.minimumConfidence < 0 ||
        o.minimumConfidence > 100)) ||
    (o.bank !== undefined && !bankNames.includes(o.bank))
  )
    throw Error("Invalid parser option value");
}
export function parseStatement(input: string, options: Options = {}) {
  validate(options);
  if (typeof input !== "string" || !input.trim())
    throw Error("Empty statement");
  if (
    input.length > maxInput ||
    (input.split(/\r?\n/).some((s) => s.length > 65536) &&
      !/^\s*[\[{]/.test(input))
  )
    throw Error("Statement or line exceeds input limit");
  if (/\0/.test(input) || /^(?:%PDF-|PK\x03\x04|<OFX>)/i.test(input))
    throw Error("Unsupported binary or statement format");
  const data = records(input, options.inputFormat ?? "AUTO", options.bank);
  if (
    !options.currency &&
    data.meta.currency &&
    Object.hasOwn(precision, data.meta.currency)
  )
    options = { ...options, currency: data.meta.currency };
  if (!options.dateFormat || options.dateFormat === "AUTO") {
    const hints = new Set<"DMY" | "MDY">();
    const observe = (date?: string) => {
      if (
        !date ||
        !/^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}$/.test(date) ||
        !isoDate(date)
      )
        return;
      const [a, b] = date.split(/[-/.]/).map(Number);
      if (a > 12) hints.add("DMY");
      else if (b > 12) hints.add("MDY");
    };
    observe(data.period.start);
    observe(data.period.end);
    for (const row of data.rows)
      observe(
        row.fields.date ??
          (row.strategy === "TEXT"
            ? row.raw.match(datePattern)?.[0]
            : undefined),
      );
    options = {
      ...options,
      dateFormat:
        data.meta.dateFormat ??
        (hints.size === 1 ? [...hints][0] : undefined) ??
        (data.bank === "State Bank of India" && data.format === "FIXED"
          ? "DMY"
          : "AUTO"),
    };
  }
  const rejectedRecords: {
    lineStart: number;
    lineEnd: number;
    originalRecord: string;
    code: string;
    description: string;
    suggestion: string;
  }[] = [];
  const warnings: string[] = [],
    transactions = [];
  const codes = new Set(
    data.balances.map((b) => currencyOf(b.raw)).filter(Boolean),
  );
  const currency =
    options.currency ??
    data.meta.currency ??
    (codes.size === 1 ? [...codes][0] : null) ??
    null;
  const bounds = new Map<string, { opening?: string; closing?: string }>();
  const bank = data.bank ?? null;
  const periodStart = isoDate(data.period.start, options.dateFormat),
    periodEnd = isoDate(data.period.end, options.dateFormat);
  const singleYear =
    periodStart &&
    periodEnd &&
    periodStart <= periodEnd &&
    periodStart.slice(0, 4) === periodEnd.slice(0, 4)
      ? periodStart.slice(0, 4)
      : null;
  for (const b of data.balances) {
    const cur = currencyOf(b.raw) ?? currency,
      value = money(b.raw, cur);
    const bound = bounds.get(cur ?? "") ?? {},
      kind = b.kind as "opening" | "closing";
    if (value === null || bound[kind] !== undefined) {
      warnings.push(
        "Invalid or repeated " + kind + " balance at line " + b.line,
      );
      continue;
    }
    bound[kind] = value;
    bounds.set(cur ?? "", bound);
  }
  for (const row of data.rows) {
    let fields = row.strategy === "TEXT" ? textFields(row.raw) : row.fields;
    const shortDate =
      row.strategy === "TEXT" && !fields.date
        ? row.raw.match(/^\d{1,2}[/-]\d{1,2}(?=\s)/)?.[0]
        : fields.date;
    let inferredDate: string | null = null;
    if (shortDate && /^\d{1,2}[/-]\d{1,2}$/.test(shortDate)) {
      if (row.strategy === "TEXT")
        fields = {
          ...textFields(row.raw.slice(shortDate.length)),
          date: shortDate,
        };
      if (singleYear) {
        const candidate = isoDate(
          shortDate + "/" + singleYear,
          options.dateFormat,
        );
        if (candidate && candidate >= periodStart! && candidate <= periodEnd!)
          inferredDate = candidate;
      }
    }
    const t = extract(row, options, currency, fields, inferredDate);
    if (row.error || (!t.originalDate && !t.amount)) {
      rejectedRecords.push({
        lineStart: row.lineStart,
        lineEnd: row.lineEnd,
        originalRecord: row.raw,
        code: "INVALID_RECORD",
        description: row.error || "No recognizable transaction fields",
        suggestion: "Supply a labelled date and amount column",
      });
      continue;
    }
    t.id = "txn-" + (transactions.length + 1);
    transactions.push(t);
  }
  if (new Set(transactions.map((t) => t.account).filter(Boolean)).size > 1)
    throw Error(
      "Multiple accounts detected. Supply each statement separately.",
    );
  const analysis = analyze(
    transactions,
    bounds,
    !!(rejectedRecords.length || warnings.length),
    options,
  );
  const dates = transactions
    .flatMap((t) => (t.transactionDate ? [t.transactionDate] : []))
    .sort();
  const result = {
    version: engineVersion,
    engine: "LedgerLens",
    engineVersion,
    parsingStrategy: data.format,
    transactionCount: transactions.length,
    metadata: {
      bank,
      currency:
        analysis.summaries.length === 1 ? analysis.summaries[0].currency : null,
      format: data.format,
      statementStart: periodStart ?? dates[0] ?? null,
      statementEnd: periodEnd ?? dates.at(-1) ?? null,
    },
    transactions,
    ...analysis,
    reviewRecords: transactions
      .filter((t) => t.validation.requiresReview)
      .map((t) => ({
        transactionId: t.id,
        lineStart: t.source.lineStart,
        lineEnd: t.source.lineEnd,
        code: "REVIEW_REQUIRED",
        description:
          t.validation.warnings.join(", ") ||
          "Review duplicate or confidence indicators",
        suggestion: "Confirm the flagged fields against the original record",
      })),
    rejectedRecords,
    ignoredLines: data.ignored,
    warnings,
  };
  if (
    options.strictMode &&
    (warnings.length ||
      rejectedRecords.length ||
      transactions.some((t) => t.validation.requiresReview))
  )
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
      const masked: Record<string, string> = Object.create(null);
      for (const [key, value] of Object.entries(s.expensesByMerchant)) {
        const k = mask(key);
        masked[k] = decimalSum(masked[k], value, s.currency);
      }
      s.expensesByMerchant = masked;
      for (const m of s.statistics.merchant) m.name = mask(m.name);
      if (s.statistics.highestValueMerchant)
        s.statistics.highestValueMerchant = mask(
          s.statistics.highestValueMerchant,
        );
      if (s.statistics.mostFrequentMerchant)
        s.statistics.mostFrequentMerchant = mask(
          s.statistics.mostFrequentMerchant,
        );
    }
  }
  return result;
}
import { decimal, units } from "./normalize";
function decimalSum(a: string | undefined, b: string, currency: string | null) {
  return decimal(units(a ?? "0") + units(b), precision[currency ?? "INR"] ?? 2);
}
export type ParserResult = ReturnType<typeof parseStatement>;
