import { Options, Transaction } from "./transaction";
type Bounds = {
    opening?: string;
    closing?: string;
};
export declare function analyze(transactions: Transaction[], bounds: Map<string, Bounds>, incomplete: boolean, options: Options): {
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
};
export {};
