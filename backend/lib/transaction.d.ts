import { DateFormat } from "./normalize";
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
    confidenceWeights?: Partial<Record<"date" | "amount" | "direction" | "description" | "structure" | "balance", number>>;
    minimumConfidence?: number;
    strictMode?: boolean;
    bank?: string;
    merchantMappings?: Record<string, string>;
    categoryOverrides?: Record<string, string>;
}
export declare function textFields(raw: string): Fields;
export declare function extract(row: Row, options: Options, defaultCurrency: string | null, f: Fields, inferredDate?: string | null): {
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
};
export type Transaction = ReturnType<typeof extract>;
export declare function keyword(t: Transaction): void;
export declare function score(t: Transaction, minimum?: number, weights?: Options["confidenceWeights"]): void;
