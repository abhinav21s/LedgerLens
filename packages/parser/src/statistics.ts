import { decimal, precision, units } from "./normalize";
import type { Options, Transaction } from "./transaction";
interface Bucket {
  sum: bigint;
  count: number;
}
export function spendingStats(
  list: Transaction[],
  currency: string,
  options: Options,
) {
  const scale = precision[currency] ?? 2,
    fmt = (n: bigint) => decimal(n, scale);
  const category = new Map<string, Bucket>(),
    merchant = new Map<string, Bucket>();
  const daily = new Map<string, Bucket>(),
    weekly = new Map<string, Bucket>(),
    monthly = new Map<string, Bucket>(),
    yearly = new Map<string, Bucket>();
  const add = (map: Map<string, Bucket>, key: string, n: bigint) => {
    const b = map.get(key) ?? { sum: 0n, count: 0 };
    b.sum += n;
    b.count++;
    map.set(key, b);
  };
  const rounded = (n: bigint, count: bigint) => (n + count / 2n) / count;
  let maxCredit: bigint | null = null,
    maxDebit: bigint | null = null,
    total = 0n,
    spend = 0n,
    count = 0;
  for (const t of list) {
    if (
      (options.fromDate &&
        (!t.transactionDate || t.transactionDate < options.fromDate)) ||
      (options.toDate &&
        (!t.transactionDate || t.transactionDate > options.toDate))
    )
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
      const d = t.transactionDate,
        day = new Date(d);
      day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
      add(daily, d, n);
      add(weekly, day.toISOString().slice(0, 10), n);
      add(monthly, d.slice(0, 7), n);
      add(yearly, d.slice(0, 4), n);
    }
  }
  const stats = (map: Map<string, Bucket>) =>
    Array.from(map, ([name, b]) => ({
      name,
      count: b.count,
      total: fmt(b.sum),
      average: fmt(rounded(b.sum, BigInt(b.count))),
      percentage: spend ? decimal(rounded(b.sum * 10000n, spend), 2) : "0.00",
    }));
  const ranked = (m: Map<string, Bucket>, byCount = false) =>
    [...m].reduce<[string, Bucket] | null>(
      (best, v) =>
        !best || (byCount ? v[1].count > best[1].count : v[1].sum > best[1].sum)
          ? v
          : best,
      null,
    )?.[0] ?? null;
  const periods = (m: Map<string, Bucket>) =>
    Object.fromEntries([...m].map(([k, v]) => [k, fmt(v.sum)]));
  const changes = Object.fromEntries(
    [...monthly].map(([month, b]) => {
      const date = new Date(month + "-01");
      date.setUTCMonth(date.getUTCMonth() - 1);
      const prior = monthly.get(date.toISOString().slice(0, 7));
      return [month, prior ? fmt(b.sum - prior.sum) : null];
    }),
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
    monthOverMonthChange: changes,
  };
}
