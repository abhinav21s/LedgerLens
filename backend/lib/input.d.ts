import { type DateFormat } from "./normalize";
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
export type Format = (typeof formats)[number];
export declare function records(input: string, requested: Format, bank?: string): {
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
    period: {
        start: string | undefined;
        end: string;
    };
    meta: {
        bank?: string;
        currency?: string;
        dateFormat?: DateFormat;
    };
    bank: string | undefined;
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
    period: {
        start: string | undefined;
        end: string;
    };
    meta: {
        bank?: string;
        currency?: string;
        dateFormat?: DateFormat;
    };
    bank: string | undefined;
};
