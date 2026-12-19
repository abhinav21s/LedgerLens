import { spendingStats } from "./statistics";
import { decimal, precision, units } from "./normalize";
import { keyword, Options, score, Transaction } from "./transaction";
type Bounds = { opening?: string; closing?: string };
export function analyze(
  transactions: Transaction[],
  bounds: Map<string, Bounds>,
  incomplete: boolean,
  options: Options,
) {
  const groups = new Map<string, Transaction[]>();
  for (const t of transactions) {
    const key = t.currency ?? "";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(t);
  }
  for (const key of bounds.keys()) if (!groups.has(key)) groups.set(key, []);
  const summaries = [],
    discrepancies = [],
    duplicates = [],
    anomalies = [],
    recurringPayments = [];
  let verified = 0,
    mismatched = false,
    complete = groups.size > 0;
  for (const [currency, list] of groups) {
    const scale = precision[currency] ?? 2,
      fmt = (n: bigint) => decimal(n, scale);
    const { opening, closing } = bounds.get(currency) ?? {};
    let up = false,
      down = false;
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1].transactionDate,
        b = list[i].transactionDate;
      if (a && b) {
        if (a < b) up = true;
        if (a > b) down = true;
      }
    }
    // When dates tie, only the opening balance can anchor an explicit posting.
    const fitsOpening = (t: Transaction | undefined) =>
      !!t &&
      opening !== undefined &&
      t.balance !== null &&
      t.amount !== null &&
      t.type !== "UNKNOWN" &&
      units(opening) + (t.type === "CREDIT" ? 1n : -1n) * units(t.amount) ===
        units(t.balance);
    const firstFits = fitsOpening(list[0]),
      lastFits = fitsOpening(list.at(-1));
    const ordered =
      !!options.order ||
      (!(up && down) &&
        (up || down || list.length === 1 || firstFits !== lastFits));
    const seq =
      options.order === "DESC" ||
      (!options.order && !up && (down || (lastFits && !firstFits)))
        ? [...list].reverse()
        : list;
    let previous = opening,
      credits = 0n,
      debits = 0n,
      unresolved = 0,
      duplicateDebits = 0n,
      duplicateCredits = 0n;
    const exact = new Map<string, Transaction>(),
      recent = new Map<string, Transaction>(),
      merchants = new Map<string, Transaction[]>();
    const breakdown = {
      category: new Map<string, bigint>(),
      merchant: new Map<string, bigint>(),
      month: new Map<string, bigint>(),
    };
    let historyDebits = 0n,
      historyCount = 0;
    const recentWithdrawals = new Map<string, { id: string; day: number }>();
    for (const t of seq) {
      const amount = t.amount === null ? null : units(t.amount);
      if (
        options.enableReconciliation !== false &&
        ordered &&
        previous !== undefined &&
        t.balance !== null &&
        amount !== null
      ) {
        const delta = units(t.balance) - units(previous);
        if (
          t.type === "UNKNOWN" &&
          amount !== 0n &&
          (delta === amount || delta === -amount) &&
          !t.validation.warnings.includes("Conflicting direction indicators")
        ) {
          t.type = delta > 0n ? "CREDIT" : "DEBIT";
          t.detectionMethod = "BALANCE_DIFFERENCE";
        }
        keyword(t);
        if (t.type !== "UNKNOWN") {
          const expected =
            units(previous) + (t.type === "CREDIT" ? amount : -amount);
          t.validation.balanceVerified = expected === units(t.balance);
          if (t.validation.balanceVerified) verified++;
          else {
            mismatched = true;
            t.validation.warnings.push("Running balance mismatch");
            discrepancies.push({
              id: t.id,
              status: "MISMATCH",
              expectedBalance: fmt(expected),
              actualBalance: t.balance,
              difference: fmt(units(t.balance) - expected),
            });
          }
        }
      }
      previous = t.balance ?? undefined;
      keyword(t);
      const identity =
        t.merchant ?? t.description.toLowerCase().replace(/\s+/g, " ").trim();
      const key = JSON.stringify([
        t.account,
        identity,
        t.paymentMethod,
        t.amount,
        t.type,
      ]);
      if (
        options.detectDuplicates !== false &&
        amount !== null &&
        (t.transactionDate || (t.referenceId && t.originalDate))
      ) {
        const fingerprint = JSON.stringify([
          key,
          t.referenceId,
          t.transactionDate ?? t.originalDate,
          t.balance,
          t.originalDescription,
        ]);
        const prior = exact.get(fingerprint),
          other = recent.get(key);
        const nearby =
          other &&
          t.transactionDate &&
          other.transactionDate &&
          !(
            other.referenceId &&
            t.referenceId &&
            other.referenceId !== t.referenceId
          ) &&
          Math.abs(
            Date.parse(t.transactionDate) - Date.parse(other.transactionDate!),
          ) <=
            3 * 86400000;
        if (prior || nearby) {
          const first = (prior ?? other)!;
          const certain = !!prior && !!(t.referenceId || t.balance);
          t.duplicateStatus = certain
            ? "EXACT_DUPLICATE"
            : "POSSIBLE_DUPLICATE";
          t.duplicateGroup = first.duplicateGroup ?? first.id;
          first.duplicateGroup = t.duplicateGroup;
          first.validation.requiresReview = true;
          duplicates.push({
            id: t.id,
            matchedId: first.id,
            group: t.duplicateGroup,
            status: t.duplicateStatus,
            reason: certain
              ? "Matching date, amount, direction, details and reference or balance"
              : "Similar payment within three days",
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
          [breakdown.month, t.transactionDate?.slice(0, 7) ?? "Undated"],
        ] as const)
          map.set(k, (map.get(k) ?? 0n) + amount);
      }
      if (
        amount !== null &&
        t.transactionDate &&
        options.enableRecurringDetection !== false
      ) {
        const k = JSON.stringify([t.account, identity, t.type]);
        if (!merchants.has(k)) merchants.set(k, []);
        merchants.get(k)!.push(t);
      }
      score(t, options.minimumConfidence, options.confidenceWeights);
      if (t.type === "DEBIT" && amount !== null) {
        if (
          options.enableAnomalyDetection !== false &&
          ordered &&
          historyCount >= 5 &&
          historyDebits > 0n &&
          amount * BigInt(historyCount) >
            historyDebits * BigInt(options.largeAmountMultiplier ?? 5)
        )
          anomalies.push({
            id: t.id,
            reason: "Debit exceeds configured multiple of prior mean",
          });
        if (
          options.enableAnomalyDetection !== false &&
          t.paymentMethod === "ATM" &&
          t.transactionDate
        ) {
          const day = Date.parse(t.transactionDate) / 86400000,
            key = t.account ?? "";
          const prior = recentWithdrawals.get(key);
          if (prior && Math.abs(day - prior.day) <= 1)
            anomalies.push({
              id: t.id,
              reason: "Multiple cash withdrawals within one day",
            });
          recentWithdrawals.set(key, { id: t.id, day });
        }
        historyDebits += amount;
        historyCount++;
      }
      if (
        options.enableAnomalyDetection !== false &&
        (t.validation.balanceVerified === false ||
          t.duplicateStatus !== "UNIQUE")
      )
        anomalies.push({
          id: t.id,
          reason:
            t.validation.balanceVerified === false
              ? "Unexpected balance change"
              : "Repeated similar payment",
        });
    }
    for (const history of merchants.values()) {
      if (history.length < 3) continue;
      history.sort((a, b) =>
        a.transactionDate!.localeCompare(b.transactionDate!),
      );
      let run = 1,
        lastFrequency = "";
      for (let i = 1; i < history.length; i++) {
        const a = history[i - 1],
          b = history[i],
          days =
            (Date.parse(b.transactionDate!) - Date.parse(a.transactionDate!)) /
            86400000;
        const frequency =
          days >= 5 && days <= 9
            ? "WEEKLY"
            : days >= 26 && days <= 35
              ? "MONTHLY"
              : days >= 85 && days <= 96
                ? "QUARTERLY"
                : days >= 355 && days <= 375
                  ? "ANNUAL"
                  : "";
        const diff = units(b.amount!) - units(a.amount!);
        if (
          options.enableAnomalyDetection !== false &&
          run >= 3 &&
          frequency === lastFrequency &&
          diff * 100n > units(a.amount!) * 10n
        )
          anomalies.push({
            id: b.id,
            reason: "Recurring payment increased more than ten percent",
          });
        if (
          frequency &&
          diff * 100n <= units(a.amount!) * 10n &&
          -diff * 100n <= units(a.amount!) * 10n
        )
          run = frequency === lastFrequency ? run + 1 : 2;
        else run = 1;
        if (run === 3)
          recurringPayments.push({
            merchant: b.merchant ?? b.description,
            currency,
            amount: b.amount,
            frequency,
            occurrences: run,
            classification: "POSSIBLE_RECURRING_PAYMENT",
          });
        if (run > 3)
          recurringPayments[recurringPayments.length - 1].occurrences = run;
        lastFrequency = frequency;
      }
    }
    const expected =
      opening === undefined ? null : units(opening) + credits - debits;
    const difference =
      expected !== null && closing !== undefined
        ? units(closing) - expected
        : null;
    if (
      options.enableReconciliation !== false &&
      difference !== null &&
      difference !== 0n
    ) {
      mismatched = true;
      discrepancies.push({
        id: "closing-" + currency,
        status: "MISMATCH",
        expectedBalance: fmt(expected!),
        actualBalance: closing,
        difference: fmt(difference),
      });
    }
    const review = list.filter((t) => t.validation.requiresReview).length;
    complete &&=
      difference === 0n &&
      list.length > 0 &&
      !unresolved &&
      !incomplete &&
      list.every((t) => t.validation.isValid && !t.duplicateGroup);
    const serialize = (map: Map<string, bigint>) =>
      Object.fromEntries([...map].map(([k, v]) => [k, fmt(v)]));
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
      expensesByMonth: serialize(breakdown.month),
    });
  }
  const status =
    options.enableReconciliation === false
      ? "INSUFFICIENT_DATA"
      : mismatched
        ? "MISMATCH"
        : complete
          ? "RECONCILED"
          : verified ||
              summaries.some(
                (s) =>
                  s.expectedClosingBalance !== null &&
                  s.closingBalance !== null,
              )
            ? "PARTIALLY_RECONCILED"
            : "INSUFFICIENT_DATA";
  return {
    summaries,
    reconciliation: {
      status,
      verified,
      total: transactions.length,
      discrepancies,
    },
    duplicates,
    anomalies,
    recurringPayments,
  };
}
