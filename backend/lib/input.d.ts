export type Fields = Record<string, string>;
export interface Row {
    fields: Fields;
    raw: string;
    lineStart: number;
    lineEnd: number;
    strategy: string;
    error?: string;
}
export declare const formats: readonly ["AUTO", "TEXT", "CSV", "TSV", "PIPE", "FIXED", "JSON"];
export type Format = typeof formats[number];
export declare function records(input: string, requested: Format): {
    rows: Row[];
    ignored: {
        line: number;
        reason: string;
    }[];
    balances: {
        kind: string;
        raw: string;
        line: number;
    }[];
    format: "JSON";
} | {
    rows: Row[];
    ignored: {
        line: number;
        reason: string;
    }[];
    balances: {
        kind: string;
        raw: string;
        line: number;
    }[];
    format: "TEXT" | "CSV" | "TSV" | "PIPE" | "FIXED";
};
