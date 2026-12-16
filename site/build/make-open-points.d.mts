/** The folder of the specification, the name of the page in it, the file that names the issues, the Part that names the kinds. */
export const SPEC_DIR: string;
export const PAGE: 'obt-open-points.md';
export const ISSUES_FILE: string;
export const KINDS_FILE: 'obt-part0-overview.md';
export type OpenPointKind = 'design' | 'waits' | 'build' | 'country';
/** The four kinds, in the order of the page, each with the title of its section. What a kind means is Part 0's. */
export const KIND_TITLES: Readonly<Record<OpenPointKind, string>>;
/** `words`: the text for the page (what stands before the point, then the point). `own`: the point's own words, whole. */
export interface OpenPoint { file: string; line: number; part: string; where: string; kind: OpenPointKind; words: string; own: string; key: string }
export interface PartRules { file: string; part: string; rules: string[] }
export interface Issues { repository: string; issues: Record<string, number> }
/** Every `.md` file under the folder of the specification, but the page itself. */
export function specFiles(dir?: string): string[];
/**
 * What one file holds: its open points; its rules that are a draft of version 1 as a whole (`drafts`); its rules of
 * version 0 that hold a draft (`mixed`); each mark that is not in its form (`problems`).
 */
export function readPart(file: string, text: string): { part: string; points: OpenPoint[]; drafts: string[]; mixed: string[]; problems: string[] };
/** What each kind means, as Part 0's table says it, and what is wrong with that table. */
export function readKinds(text: string): { meanings: Partial<Record<OpenPointKind, string>>; problems: string[] };
/** The same for the whole text. `problems` is empty when each mark is in its form and Part 0 names the four kinds. */
export function openPointsOf(dir?: string): { points: OpenPoint[]; drafts: PartRules[]; mixed: PartRules[]; meanings: Partial<Record<OpenPointKind, string>>; problems: string[] };
/** The issues of the file, held to the points: an entry that names no design question, or whose words its point does not hold, is a problem. */
export function readIssues(points: OpenPoint[], file?: string): Issues & { problems: string[] };
/** The page, as text. The same parts give the same page. */
export function pageOf(read: { points: OpenPoint[]; drafts: PartRules[]; mixed: PartRules[]; meanings: Partial<Record<OpenPointKind, string>> }, issues: Issues): string;
/** The command: `args` are its words (`--check`, `--spec <dir>`, `--issues <file>`). It answers the exit code. */
export function run(args: string[], say?: (line: string) => void, complain?: (line: string) => void): number;
