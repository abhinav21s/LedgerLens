/** Each adapter describes the synthetic labelled layout exercised in banks.test.cjs.
 * Printed headings, not institution identity, determine the meaning of each field.
 */
export declare const adapters: {
    name: string;
    date: string;
    description: string;
    debit: string;
    credit: string;
    balance: string;
}[];
export declare function bankAdapter(heading: string): {
    name: string;
    date: string;
    description: string;
    debit: string;
    credit: string;
    balance: string;
} | undefined;
