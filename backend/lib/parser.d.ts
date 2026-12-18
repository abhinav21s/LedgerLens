import { Options } from "./transaction";
export type { Options as ParserOptions, Transaction } from "./transaction";
export { isoDate, money } from "./normalize";
export declare const maxInput: number;
export declare function parseStatement(input: string, options?: Options): {
    reviewRecords: {
        transactionId: string;
        lineStart: number;
        lineEnd: number;
        code: string;
        description: string;
        suggestion: string;
    }[];
    rejectedRecords: {
        lineStart: number;
        lineEnd: number;
        originalRecord: string;
        code: string;
        description: string;
        suggestion: string;
    }[];
    ignoredLines: {
        line: number;
        reason: string;
    }[];
    warnings: string[];
    summaries: {
        currency: string | null;
        totalTransactions: number;
        totalCredits: string;
        totalDebits: string;
        netCashFlow: string;
        openingBalance: string | null;
        closingBalance: string | null;
        expectedClosingBalance: string | null;
        requiresReview: number;
        unresolved: number;
        validTransactions: number;
        duplicateCount: number;
        statistics: {
            fromDate: string | null;
            toDate: string | null;
            highestCredit: string | null;
            highestDebit: string | null;
            averageAmount: string | null;
            category: {
                name: string;
                count: number;
                total: string;
                average: string;
                percentage: string;
            }[];
            merchant: {
                name: string;
                count: number;
                total: string;
                average: string;
                percentage: string;
            }[];
            largestExpenseCategory: string | null;
            highestValueMerchant: string | null;
            mostFrequentMerchant: string | null;
            uncategorized: string;
            daily: {
                [k: string]: string;
            };
            weekly: {
                [k: string]: string;
            };
            monthly: {
                [k: string]: string;
            };
            yearly: {
                [k: string]: string;
            };
            monthOverMonthChange: {
                [k: string]: string | null;
            };
        };
        exactDuplicateDebits: string;
        exactDuplicateCredits: string;
        expensesByCategory: {
            [k: string]: string;
        };
        expensesByMerchant: {
            [k: string]: string;
        };
        expensesByMonth: {
            [k: string]: string;
        };
    }[];
    reconciliation: {
        status: string;
        verified: number;
        total: number;
        discrepancies: {
            id: string;
            status: string;
            expectedBalance: string;
            actualBalance: string | undefined;
            difference: string;
        }[];
    };
    duplicates: {
        id: string;
        matchedId: string;
        group: string;
        status: string;
        reason: string;
    }[];
    anomalies: {
        id: string;
        reason: string;
    }[];
    recurringPayments: {
        merchant: string;
        currency: string;
        amount: string | null;
        frequency: string;
        occurrences: number;
        classification: string;
    }[];
    version: string;
    engine: string;
    engineVersion: string;
    parsingStrategy: "TEXT" | "CSV" | "TSV" | "PIPE" | "FIXED" | "JSON";
    transactionCount: number;
    metadata: {
        bank: string | null;
        currency: string | null;
        format: "TEXT" | "CSV" | "TSV" | "PIPE" | "FIXED" | "JSON";
        statementStart: string;
        statementEnd: string | null;
    };
    transactions: {
        id: string;
        originalDate: string | null;
        transactionDate: string | null;
        valueDate: string | null;
        description: string;
        originalDescription: string;
        originalAmount: string;
        originalBalance: string | null;
        merchant: string | null;
        category: string;
        categoryConfidence: string;
        paymentMethod: string;
        referenceId: string | null;
        account: string | null;
        amount: string | null;
        balance: string | null;
        currency: string | null;
        type: string;
        detectionMethod: string;
        duplicateStatus: string;
        duplicateGroup: string | null;
        confidence: {
            score: number;
            level: string;
            reasons: string[];
        };
        validation: {
            isValid: boolean;
            balanceVerified: boolean | null;
            requiresReview: boolean;
            warnings: string[];
        };
        source: {
            lineStart: number;
            lineEnd: number;
            strategy: string;
            originalRecord: string;
        };
    }[];
};
export type ParserResult = ReturnType<typeof parseStatement>;
