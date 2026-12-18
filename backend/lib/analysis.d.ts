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
