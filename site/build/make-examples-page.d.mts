/** The folder of the specification, the examples' folder in it, the page, and the zip the site serves of the folder. */
export const SPEC_DIR: string;
export const EXAMPLES: 'examples-v0';
export const PAGE: 'obt-examples.md';
export const ZIP_NAME: 'obt-examples-v0.zip';
/** One step of the page: its anchor, its title, its words (made from the facts of the files), its rules (a Part's name, slug and clause), its files, the file whose JSON it shows. */
export interface ExampleSection {
  anchor: string; title: string; words: (facts: Record<string, unknown>) => string;
  rules: ReadonlyArray<readonly [string, string, string]>;
  files: readonly string[]; show: string | null;
}
export const SECTIONS: readonly ExampleSection[];
interface Verdict { verdict: string; complete: boolean; steps: Array<{ id: string; ok: boolean | null; code: string; detail?: string }> }
/** The reference checker's answers, at the time of `check-options.json`: the two keys (by file), the permit, each step, the receipt. */
export function checkExamples(dir?: string): Promise<{
  keys: Record<string, Verdict & { keyDigest: string | null; claims: Record<string, unknown> | null }>;
  permit: Verdict & { permitDigest: string | null };
  steps: Array<{ file: string; result: { ok: boolean; code: string; digest?: string; detail?: string } }>;
  receipt: Verdict & { timeStamp: { at: string; tsa: string } | null; statusAsOf: string | null };
}>;
/** The twins (`<name>.json`) of the folder's signed files, certificates and revocation lists, as text by file name. */
export function twinsOf(dir?: string): Promise<Record<string, string>>;
/** A file this maker writes: a twin or an answer (`check-*.json`), never `check-options.json`. */
export function isMade(name: string): boolean;
/** The twins, the answers and the page, as text, and every file name the options name. */
export function madeFiles(dir?: string): Promise<{ made: Record<string, string>; page: string; named: Set<string>; answers: Awaited<ReturnType<typeof checkExamples>> }>;
/** The copies of `copies` that are not byte for byte the certificate of each file they name, as `<copy> (not a copy of the certificate in <file>)`. */
export function copyFaultsOf(files: Record<string, Buffer>, options: Record<string, unknown>): string[];
/** The command: `args` are its words (`--check`, `--spec <dir>`). It answers the exit code. */
export function run(args: string[], say?: (line: string) => void, complain?: (line: string) => void): Promise<number>;
