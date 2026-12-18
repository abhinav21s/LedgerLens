export type DateFormat = "DMY" | "MDY" | "YMD" | "AUTO";
export declare const datePattern: RegExp;
export declare function isoDate(raw: string | undefined, format?: DateFormat): string | null;
export declare const precision: Record<string, number>;
export declare function currencyOf(raw: string): string | null;
export declare function decimal(units: bigint, scale: number): string;
export declare function units(value: string): bigint;
export declare function money(raw: string, currency: string | null): string | null;
export declare function mask(s: string): string;
