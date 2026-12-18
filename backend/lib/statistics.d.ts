import type { Options, Transaction } from "./transaction";
export declare function spendingStats(list: Transaction[], currency: string, options: Options): {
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
