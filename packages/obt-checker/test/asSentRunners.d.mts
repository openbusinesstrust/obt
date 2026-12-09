import type { CheckOptions, KeyCheckOptions } from '../src/index.mjs';
export const WHITE_SPACE: readonly string[];
export interface AsSentFixture { text: string; statusUri: string; options: CheckOptions | KeyCheckOptions | (Record<string, unknown> & { fetchStatusList: (uri: string) => Promise<string> }) }
export function runAsSent(m: { index: unknown; permit: unknown }, fx: { receipt: AsSentFixture; key: AsSentFixture; permit: AsSentFixture }): Promise<string[]>;
