import {
  currencyOf,
  datePattern,
  DateFormat,
  isoDate,
  money,
  precision,
} from "./normalize";
import { Fields, Format, Row } from "./input";
export interface Options {
  dateFormat?: DateFormat;
  currency?: string;
  inputFormat?: Format;
  order?: "ASC" | "DESC";
  detectDuplicates?: boolean;
  enableCategorization?: boolean;
  enableReconciliation?: boolean;
  enableRecurringDetection?: boolean;
  enableAnomalyDetection?: boolean;
  maskSensitiveData?: boolean;
  fromDate?: string;
  toDate?: string;
  largeAmountMultiplier?: number;
  confidenceWeights?: Partial<
    Record<
      "date" | "amount" | "direction" | "description" | "structure" | "balance",
      number
    >
  >;
  minimumConfidence?: number;
  strictMode?: boolean;
  bank?: string;
  merchantMappings?: Record<string, string>;
  categoryOverrides?: Record<string, string>;
}
const categories: [RegExp, string, string?][] = [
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
  [/transfer|neft|imps|rtgs/i, "Transfer"],
];
const token =
  /(?<![\w/.,])(?:[-+(]\s*)?(?:(?:INR|USD|EUR|GBP|JPY|KWD|BHD|Rs\.?|₹|\$|€|£|¥)\s*)?[\d][\d.,]*(?:\)|-)?(?![\w/.,])/gi;
const indicator = /\b(?:dr|cr|debited|credited|debit|credit)\b/gi;
export function textFields(raw: string): Fields {
  const date = raw.match(datePattern)?.[0] ?? "";
  const rest = date ? raw.replace(date, " ") : raw;
  const values = [...rest.matchAll(token)].filter(
    (m) =>
      !/\b(?:ref|utr|cheque|imps|rtgs|upi|neft)\s*[:#-]?\s*$/i.test(
        rest.slice(Math.max(0, m.index! - 80), m.index),
      ),
  );
  const balanceLabel = rest.match(/\b(?:balanceafter|balance|bal)\b\s*[:=]?/i);
  const amountTokens = balanceLabel
    ? values.filter((m) => m.index! < balanceLabel.index!)
    : values.slice(0, 1);
  const balanceTokens = balanceLabel
    ? values.filter((m) => m.index! > balanceLabel.index!)
    : values.slice(1);
  const flags = rest.match(indicator) ?? [];
  const segments: string[] = [];
  let offset = 0;
  for (const m of values) {
    segments.push(rest.slice(offset, m.index));
    offset = m.index! + m[0].length;
  }
  segments.push(rest.slice(offset));
  const description = segments.join(" ");
  return {
    date,
    amount: amountTokens[0]?.[0] ?? "",
    balance: balanceTokens[0]?.[0] ?? "",
    type: flags.join(" "),
    description: description
      .replace(indicator, "")
      .replace(/\b(?:balanceafter|balance|bal)\b\s*[:=]?/gi, "")
      .replace(/\s+/g, " ")
      .trim(),
    extra:
      amountTokens.length > 1 || balanceTokens.length > 1
        ? "Additional monetary fields require column mapping"
        : "",
  };
}
export function extract(
  row: Row,
  options: Options,
  defaultCurrency: string | null,
  f: Fields,
  inferredDate: string | null = null,
) {
  const warnings: string[] = [];
  if (f.extra) warnings.push(f.extra);
  const populated = (v: string) => v && !/^[-–—]$/.test(v);
  // Many tabular exports fill the unused side with zero.
  let debit = populated(f.debit),
    credit = populated(f.credit);
  const declared = f.currency || defaultCurrency;
  if (debit && credit) {
    const d = money(f.debit, declared),
      c = money(f.credit, declared);
    if (
      d !== null &&
      /^0(?:\.0+)?$/.test(d) &&
      c !== null &&
      !/^0(?:\.0+)?$/.test(c)
    )
      debit = false;
    else if (
      c !== null &&
      /^0(?:\.0+)?$/.test(c) &&
      d !== null &&
      !/^0(?:\.0+)?$/.test(d)
    )
      credit = false;
  }
  const rawAmount = (debit ? f.debit : credit ? f.credit : f.amount) ?? "";
  const indicated = (value: string) => {
    const detected = currencyOf(value);
    return /\$/.test(value) &&
      declared &&
      ["USD", "CAD", "AUD"].includes(declared.toUpperCase())
      ? declared.toUpperCase()
      : detected;
  };
  const currency =
    (
      f.currency ||
      indicated(rawAmount) ||
      indicated(f.balance ?? "") ||
      defaultCurrency
    )?.toUpperCase() ?? null;
  if (
    new Set(
      [
        indicated(rawAmount),
        indicated(f.balance ?? ""),
        f.currency?.toUpperCase(),
      ].filter(Boolean),
    ).size > 1
  )
    warnings.push("Conflicting currency indicators");
  if (currency && !Object.hasOwn(precision, currency))
    warnings.push("Unsupported currency");
  if (/\$|¥/.test(rawAmount) && !f.currency && !options.currency)
    warnings.push("Confirm currency symbol");
  let amount = money(rawAmount, currency);
  if (warnings.includes("Conflicting currency indicators") || (debit && credit))
    amount = null;
  const balance = f.balance ? money(f.balance, currency) : null;
  const date = inferredDate ?? isoDate(f.date, options.dateFormat),
    valueDate = isoDate(f.valueDate, options.dateFormat);
  const description = f.description ?? "";
  if (!date) warnings.push("Missing, invalid or ambiguous transaction date");
  if (f.valueDate && !valueDate)
    warnings.push("Invalid or ambiguous value date");
  if (amount === null) warnings.push("Missing or invalid amount");
  if (f.balance && balance === null) warnings.push("Invalid balance");
  if (!description) warnings.push("Missing description");
  let type = "UNKNOWN",
    detectionMethod = "UNKNOWN";
  const flags = [f.type, rawAmount].join(" ");
  const dr = /\b(?:dr|debit|debited|withdrawal)\b/i.test(flags),
    cr = /\b(?:cr|credit|credited|deposit)\b/i.test(flags);
  const signedDebit = amount?.startsWith("-");
  if (
    (debit && credit) ||
    (dr && cr) ||
    (debit && cr) ||
    (credit && (dr || signedDebit)) ||
    (cr && signedDebit)
  )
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
  const merchant =
    options.merchantMappings &&
    Object.hasOwn(options.merchantMappings, description)
      ? options.merchantMappings[description]
      : (rule?.[2] ?? null);
  const category =
    options.enableCategorization === false
      ? "Uncategorized"
      : options.categoryOverrides &&
          Object.hasOwn(options.categoryOverrides, merchant ?? description)
        ? options.categoryOverrides[merchant ?? description]
        : (rule?.[1] ?? "Uncategorized");
  const paymentMethod =
    description
      .match(/\b(UPI|NEFT|RTGS|IMPS|ATM|POS|CHEQUE|CASH|NACH|ECS|CARD)\b/i)?.[0]
      .toUpperCase() ??
    (/international transfer/i.test(description)
      ? "INTERNATIONAL_TRANSFER"
      : /transfer/i.test(description)
        ? "BANK_TRANSFER"
        : "UNKNOWN");
  const referenceId =
    f.reference ||
    description.match(
      /\b(?:UTR|REF(?:ERENCE)?|UPI|NEFT|IMPS|RTGS|CHEQUE|MERCHANT REF|GATEWAY REF)[/:# -]+([A-Z0-9-]*\d[A-Z0-9-]{3,})\b/i,
    )?.[1] ||
    null;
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
    duplicateGroup: null as string | null,
    confidence: { score: 0, level: "VERY_LOW", reasons: [] as string[] },
    validation: {
      isValid: false,
      balanceVerified: null as boolean | null,
      requiresReview: false,
      warnings,
    },
    source: {
      lineStart: row.lineStart,
      lineEnd: row.lineEnd,
      strategy: row.strategy,
      originalRecord: row.raw,
    },
  };
}
export type Transaction = ReturnType<typeof extract>;
export function keyword(t: Transaction) {
  if (
    t.type !== "UNKNOWN" ||
    t.validation.warnings.includes("Conflicting direction indicators")
  )
    return;
  const debit = /\b(?:paid|purchase|withdrawal|debited)\b/i.test(t.description);
  const credit = /\b(?:received|salary|refund|deposit)\b/i.test(t.description);
  if (debit !== credit) {
    t.type = debit ? "DEBIT" : "CREDIT";
    t.detectionMethod = "KEYWORD";
  }
}
export function score(
  t: Transaction,
  minimum = 75,
  weights: Options["confidenceWeights"] = {},
) {
  const w = {
    date: 20,
    amount: 25,
    direction: 20,
    description: 10,
    structure: 10,
    balance: 15,
    ...weights,
  };
  const checks: [boolean, number, string][] = [
    [!!t.transactionDate, w.date, "Valid transaction date"],
    [t.amount !== null, w.amount, "Valid amount"],
    [
      t.type !== "UNKNOWN",
      t.detectionMethod === "KEYWORD" ? w.direction / 2 : w.direction,
      "Direction from " + t.detectionMethod,
    ],
    [!!t.description, w.description, "Description present"],
    [!!t.originalDate && !!t.amount, w.structure, "Recognized structure"],
    [
      t.validation.balanceVerified === true,
      w.balance,
      "Running balance verified",
    ],
  ];
  const earned = checks.filter(([ok]) => ok);
  const score = Math.round(
    (100 * earned.reduce((v, [, w]) => v + w, 0)) /
      (Object.values(w).reduce((a, b) => a + b, 0) -
        (t.validation.balanceVerified === null ? w.balance : 0)),
  );
  if (t.type === "UNKNOWN") t.validation.warnings.push("Unknown direction");
  t.validation.isValid = !t.validation.warnings.length;
  t.validation.requiresReview =
    !t.validation.isValid || score < minimum || t.duplicateStatus !== "UNIQUE";
  t.confidence = {
    score,
    level:
      score >= 90
        ? "HIGH"
        : score >= 75
          ? "MEDIUM"
          : score >= 50
            ? "LOW"
            : "VERY_LOW",
    reasons: [
      ...earned.map(([, , reason]) => reason),
      ...(t.validation.balanceVerified === null
        ? ["Balance check unavailable"]
        : []),
      ...t.validation.warnings,
    ],
  };
}
