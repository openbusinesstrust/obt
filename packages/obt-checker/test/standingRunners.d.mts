export function fourBitList(values: number[]): Uint8Array;
export function runStanding(m: unknown, tools: { deflate: (bytes: Uint8Array) => Uint8Array; inflate: (bytes: Uint8Array) => Uint8Array; receiptLists: Array<{ token: string; idx: number; value: number }>; subtle?: SubtleCrypto }): Promise<string[]>;
