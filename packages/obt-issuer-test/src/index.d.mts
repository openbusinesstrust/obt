// WebCrypto's type as the checker's own declarations give it: a Node project has no DOM library.
import type { SubtleCrypto } from '@openbusinesstrust/checker';

/** The format of a test set: `obt-issuer-test-set/v0`. */
export declare const TEST_SET_FORMAT: 'obt-issuer-test-set/v0';
/** The test set that this package publishes: the path of its JSON file. */
export declare const TEST_SET_FILE: string;
/** The forms of an instance, each with the end of its file name. */
export declare const INSTANCE_FORMS: Readonly<{ 'ubl-2.1': '.xml' }>;
/** OBT Part 3 OBT-RCP-5.3-01: the document types of a version 0 receipt. */
export declare const RECEIPT_DOCUMENT_TYPES: readonly ['380', '381', '383', '386'];
/** The status that a sale's receipt has when every sale of the set has its answer. */
export declare const EXPECTED_STATUSES: readonly ['valid', 'corrected'];
/**
 * The limits of the receipt's own schema (OBT Part 3): the lines of a document, the decisions of a receipt, the line
 * ranges of a decision.
 */
export declare const MAX_LINES: 1000000;
export declare const MAX_DECISIONS: 256;
export declare const MAX_LINE_RANGES: 512;

/** One case of the OBT VAT test packs: the pack, its version, the id of the case and its day. */
export interface TestSetCase { pack: string; version: string; id: string; date: string }

/** One expected decision of a sale. */
export interface TestSetDecision {
  /** OBT Part 3 OBT-RCP-5.5-01: `"all"`, or `[first, last]` pairs of line numbers that go up and do not overlap. */
  lines: 'all' | Array<[number, number]>;
  net: string;
  vat: string;
  /**
   * The region of the place of supply, in the words of the country annex (`mainland`), where the place is in a State
   * with regions and the case gives no region. A receipt's decision states that region.
   */
  place_region?: string;
  case: TestSetCase;
  /**
   * The facts of the case, in the words of the VAT packs: what the decision turns on and an invoice does not state
   * (the seller's region, the customer's status, the answer of the check of its VAT number, the conditions of a
   * national list item). The issuer's test build takes them as given.
   */
  facts: Record<string, unknown>;
  /**
   * What the case expects, in the words of the VAT packs. The runner of the test (not in this version) compares a
   * decision of a receipt with it as the package `@openbusinesstrust/vat-conformance` compares an engine's answer
   * (`compareAnswer`).
   */
  expect: Record<string, unknown>;
}

/**
 * A party of a sale: its country, and whether its VAT number is on the document. The set leaves `vat_id_on_document`
 * out where the issuer's own document decides it: the seller of a sale of category O (a bound EN 16931 instance
 * carries no VAT number there, OBT Part 3 OBT-RCP-5.5-10; another form may print it).
 */
export interface TestSetParty { country: string; vat_id_on_document?: boolean }

interface TestSetItemBase {
  /** The id of the sale. The instance has it as its number (BT-1). */
  id: string;
  title: string;
  /** The instance, from the folder of the set: `sales/<id>.xml`. */
  file: string;
  form: 'ubl-2.1';
  /** The SHA-256 of the bytes of the instance, in small hex digits. No receipt is held to it. */
  sha256: string;
  /** The version of the CEN EN 16931 validation artefacts that the instance passes. */
  cen_validated: string;
}

/** A sale that gets a receipt, and what that receipt holds. */
export interface TestSetReceiptItem extends TestSetItemBase {
  expects: 'receipt';
  /** `corrected` for a sale that a later sale of the set corrects (OBT Part 3 OBT-RCP-5.3-14). */
  status: 'valid' | 'corrected';
  /**
   * For a credit or debit note: the id of the earlier sale that it corrects. Its receipt names that sale's receipt in
   * `preceding`.
   */
  corrects?: string;
  /**
   * `chargeable_date`: the day of a payment on account, when the VAT becomes chargeable before the supply (OBT Part 3
   * OBT-RCP-5.3-15). The sale is of the day of its case: that day, or else the supply date. A receipt may state a
   * `chargeable_date` by the issuer's own document where the set states none. The amounts are without a sign: the
   * sign in a receipt is the one printed on the issuer's document (OBT-RCP-5.1-03). `self_billed`: the buyer drew up
   * the document (OBT-RCP-5.3-23); `type` stays the seller's own type.
   */
  document: {
    type: '380' | '381' | '383' | '386'; self_billed?: true; supply_date: string; chargeable_date?: string; currency: string; net: string; vat: string; gross: string; line_count: number;
    deliver_to_country?: string;
  };
  seller: TestSetParty;
  buyer: TestSetParty;
  decisions: TestSetDecision[];
}

/** A sale that gets no receipt: the receipt rules refuse it. */
export interface TestSetRefusedItem extends TestSetItemBase {
  expects: 'no_receipt';
  /**
   * The rule of OBT Part 3 that says so (the id of a requirement, `OBT-RCP-4-02`, or a clause that has no ids,
   * `Part 3 clause 1`), and its words. A refusal of the issuer passes when it names that rule.
   */
  why: { rule: string; words: string };
  /** The document type of the sale (UNTDID 1001), as its instance states it. */
  document_type: string;
  /** The case of the VAT packs that gives the facts of the sale. */
  case: TestSetCase;
  facts: Record<string, unknown>;
}

export type TestSetItem = TestSetReceiptItem | TestSetRefusedItem;

export interface TestSet {
  $comment?: string;
  format: 'obt-issuer-test-set/v0';
  version: string;
  /** The State whose rules govern the documents: the seller's country (OBT Part 3 OBT-RCP-4-02). */
  governing_state: string;
  cen_validation: { artefacts: string; version: string; rule: string };
  /**
   * The OBT VAT test packs that the cases are of: each with its version, the SHA-256 of its file and the day its law
   * was read.
   */
  packs: Array<{ pack: string; version: string; sha256: string; law_read_on: string }>;
  /** The paths that this version of the set does not hold, each with the reason. */
  missing: Array<{ path: string; why: string }>;
  items: TestSetItem[];
}

/** A set that was read: with the SHA-256 of its own file, and each instance. */
export type LoadedTestSet = Omit<TestSet, 'items'> & { sha256: string; items: Array<TestSetItem & { bytes: Uint8Array }> };

/**
 * What breaks the FORM of a test set, as texts: an empty list when it has its form. It reads no file. `set` is the
 * set as its file gives it (`JSON.parse`). It does not run the receipt rules of OBT Part 3 on the expected values.
 */
export declare function validateTestSet(set: unknown): string[];

/** A VAT pack in hand, as `loadPacks` of the package `@openbusinesstrust/vat-conformance` gives it. */
export interface PackInHand { pack: string; version: string; sha256: string; cases: ReadonlyArray<{ id: string; date: string; facts: unknown; expect: unknown }> }

/**
 * Reads a test set and its instances. `file` is the path of the set's file. `packs` are the VAT packs in hand
 * (default: every published version of the package `@openbusinesstrust/vat-conformance`'s packs, `loadPublishedPacks`:
 * a set names the version it was made from); they are trusted. A wrong argument is a
 * TypeError. Else it throws an Error that names the file, and the sale where there is one, when the set cannot be
 * read, is not I-JSON or has not its form; when a pack that it names is not one of the packs in hand; when a sale
 * has not the facts or the expected decision of its case; when an instance cannot be read, is reached through a
 * symbolic link below the set's own folder, or has not the SHA-256 that its item states.
 */
export declare function loadTestSet(file?: string, options?: { packs?: ReadonlyArray<PackInHand> }): LoadedTestSet;

// ---------------------------------------------------------------- the answers of an issuer (OBT-CHK-7.5-03)
/** The format of an answers file: `obt-issuer-test-answers/v0`. */
export declare const ANSWERS_FORMAT: 'obt-issuer-test-answers/v0';
/** The name of the answers file in an answers folder. */
export declare const ANSWERS_FILE: 'answers.json';
export declare const MAX_ANSWER_FILE_BYTES: number;
export declare const MAX_TIME_STAMP_AUTHORITIES: 8;
/** The most standby certificates of an answers folder (OBT-CHK-7.5-09). */
export declare const MAX_STANDBY_FILES: 8;

/** The build that an issuer runs the test on (OBT-CHK-7.5-01): the engine that its receipts name. */
export interface TestBuild { engine: { id: string; version: string; data: string } }
/** The issuer: its name and its `organizationIdentifier`. */
export interface TestIssuer { name: string; organization_identifier: string }

/** `answers.json`: each file by its name in the answers folder. */
export interface Answers {
  format: 'obt-issuer-test-answers/v0';
  issuer: TestIssuer;
  build: TestBuild;
  /** The certificate (DER) of the issuer's test certification authority (OBT-CHK-7.5-02). */
  test_authority: string;
  /**
   * The certificate policy OIDs of the seal certificates of that authority, in dotted decimal: 1 to 8 (Part 3
   * OBT-RCP-10-08).
   */
  seal_policies: string[];
  /** The root certificates (DER) of the time-stamp provider that the issuer will use. */
  time_stamp_authorities: string[];
  /**
   * OBT-CHK-7.5-09: 1 to 8 files, each the body that the issuer would upload to the OBT host for one seal that signs
   * its test status lists (Part 3 OBT-RCP-9.6-08): a JSON array of the standby certificate for the test standby key,
   * then the seal and its chain, in base64 DER. makeStandbyCertificate of `@openbusinesstrust/checker/standby` makes
   * it, with the list of testIssuerList.
   */
  standby: string[];
  /** The test set that the answers are for. */
  set: { version: string; sha256: string };
  /**
   * One answer for each sale, by its id: the issuer's own document, the receipt and its time stamp; or a refusal with
   * the rule that it names.
   */
  items: Record<string, { document: string; receipt: string; time_stamp: string } | { refused: { rule: string } }>;
}

/** An answer that was read: the bytes of the document and of the time stamp, the receipt as text. */
export type LoadedAnswer = { document: Uint8Array; documentFile: string; receipt: string; timeStamp: Uint8Array } | { refused: { rule: string } };
/** The answers of an issuer, read: with the bytes of each file. */
export type LoadedAnswers = Omit<Answers, 'items' | 'standby'> & { authority: Uint8Array; timeStampAuthorities: Uint8Array[]; standby: Array<{ file: string; body: string }>; items: Record<string, LoadedAnswer> };

/**
 * What breaks the form of an answers file for `set`, as texts: an empty list when it has its form. It reads no file.
 */
export declare function validateAnswers(answers: unknown, set: LoadedTestSet): string[];
/**
 * Reads an answers folder for `set`. A wrong argument is a TypeError. Else it throws an Error that names the file when
 * `answers.json` cannot be read, is not I-JSON or has not its form, or when a file that it names cannot be read, is
 * reached through a symbolic link below the folder, is empty, or is too large; or when a receipt is no SD-JWT as a
 * text, or a standby file is not UTF-8.
 */
export declare function loadAnswers(folder: string, set: LoadedTestSet): LoadedAnswers;

// ---------------------------------------------------------------- the test issuer list (OBT-CHK-7.5-02, 7.5-09)
/** The name of the operator of a test list. */
export declare const TEST_LIST_OPERATOR: 'OBT issuer test runner';
/**
 * The DER of the certificate of the test standby key (OBT-CHK-7.5-09): the OBT standby key that every test list
 * names. Nobody holds its private key; it is on no real list. A copy: the runner reads its own.
 */
export declare const TEST_STANDBY_KEY: Uint8Array;
/**
 * The end of that certificate, 31 December 2036 23:59:59 UTC (the start of its last second; a copy). No reader reads
 * it, but the runner uses the key no longer: a first run after that last second fails its standby check.
 */
export declare const TEST_STANDBY_KEY_ENDS: Date;
/**
 * The kinds of credential that a test list names the issuer for: receipts, or Business Keys with their facts ([5] Table
 * 3).
 */
export declare const TEST_KINDS: readonly ['receipt', 'key'];
export interface TestListOptions {
  issuer: { name: string; organizationIdentifier: string }; authority: Uint8Array;
  /**
   * The certificate policy OIDs of the seal certificates that the test authority issues to the issuer (Part 3
   * OBT-RCP-10-08).
   */
  sealPolicies: string[];
  territory: string; now: Date; subtle?: SubtleCrypto;
  /**
   * `receipt` (the default) or `key`. For `key`, `facts` are the facts that the list names for the issuer (1 or more of
   * the list's facts).
   */
  kind?: 'receipt' | 'key'; facts?: string[];
}
/**
 * Makes the test issuer list of one run, signed with a key that is made for it and not kept: the list, and the
 * certificate of that key. It names the service as granted from the start of the authority's certificate, never after
 * the run, and the test standby key as the OBT standby key.
 */
export declare function makeTestIssuerList(options: TestListOptions): Promise<{ jws: string; anchor: Uint8Array }>;
/**
 * The test issuer list of one run, as the reference checker's own reader read it: the option `issuerList` of
 * `checkReceipt`, and the list that makeStandbyCertificate takes to make the issuer's standby certificate for the test.
 * It throws when that reader refuses the list.
 */
export declare function testIssuerList(options: TestListOptions): Promise<import('@openbusinesstrust/checker/issuer-list').IssuerList>;
/** The trust anchors of now of one run, out of the test issuer list. It throws when that reader refuses the list. */
export declare function testTrustAnchors(options: TestListOptions): Promise<{ trustAnchors: Uint8Array[]; trustAnchorIssuers: string[][]; trustAnchorPolicies: Array<Record<string, string[]>> }>;

// ---------------------------------------------------------------- the runner (OBT-CHK-7.5-04, 7.5-05, 7.5-09)
// Who runs it: the runner is a tool. Its caller gives it its clock, the list of tested engines, the type metadata and
// the functions that read the network, and the answer of the first run goes to the second run as plain data. So a
// run proves something only to the one who made it.
export declare const REVOKED_STATUSES: readonly ['invalid', 'withdrawn'];
export declare const RECEIPT_MEDIA_TYPE: 'application/dc+sd-jwt';
export declare const TIME_STAMP_MEDIA_TYPE: 'application/timestamp-reply';
/**
 * OBT-CHK-7.5-09: the issuer's folder on the OBT host when the runner reads a standby certificate as the host would.
 */
export declare const STANDBY_TEST_FOLDER: 'issuer-test';

/** One check of one sale: its name, whether it passes, and what was found. */
export interface RunCheck { name: string; pass: boolean; detail: string }
/** What a run read of a receipt. `receipt_sha256` is the SHA-256 of the issuer-signed JWT. */
export interface ReceiptRead { verdict: string; complete: boolean; status: string | null; status_list_iat: number | null; receipt_sha256: string }
/**
 * The result of one sale in the first run. What was read is there when the answer was a receipt of a sale that gets
 * one.
 */
export type FirstRunItem = { id: string; expects: 'receipt' | 'no_receipt'; pass: boolean; checks: RunCheck[] } & Partial<ReceiptRead & { address: string | null }>;
export interface FirstRun {
  run: 1;
  time: string;
  /** The `organization_identifier` of the issuer of the answers, and the SHA-256 of the set. */
  issuer: string;
  set: string;
  type_metadata_sha256: string;
  /** Each root of the time-stamp provider that the answers name, with the number of receipts whose stamp ends at it. */
  time_stamp_authorities: Array<{ sha256: string; stamps: number }>;
  /** One item for each sale of the set, in its order. */
  items: FirstRunItem[];
  /** The two receipts that the issuer is to revoke before the second run. */
  named: string[];
  /**
   * OBT-CHK-7.5-09: the standby check. Its checks, in this order: `key` (the test standby key has not ended; alone
   * when it has), one `upload` for each standby file (the OBT host would keep it), and `seals` (the run read a status
   * list, and each seal that signs one has a file that the host would keep).
   */
  standby: { pass: boolean; checks: RunCheck[] };
  pass: boolean;
}
/** The result of one receipt of the first run in the second run. */
export type SecondRunItem = { id: string; named: boolean; pass: boolean; checks: RunCheck[] } & Partial<ReceiptRead>;
export interface SecondRun { run: 2; time: string; issuer: string; set: string; items: SecondRunItem[]; pass: boolean }

/** A tested engine, as the `listing` of `checkImplementations` of `@openbusinesstrust/vat-conformance` gives it. */
export interface ListedEngine { engine: { id: string; version: string; data: string }; level: number }
/** What an address answers: the status, the Content-Type and the body. */
export interface AddressAnswer { status: number; type: string; body: Uint8Array }
export interface RunOptions {
  set: LoadedTestSet;
  answers: LoadedAnswers;
  /** The time of the run. */
  now: Date;
  /** The bytes of the receipt's type metadata file. */
  typeMetadata: Uint8Array;
  fetchStatusList?: (uri: string) => Promise<string>;
  fetchCrl?: (uri: string) => Promise<Uint8Array>;
  subtle?: SubtleCrypto;
}
/**
 * Where the claims of a receipt do not hold what a sale of the set decides, as texts: an empty list when they hold it.
 */
export declare function claimDifferences(sale: TestSetReceiptItem, claims: Record<string, unknown>): string[];
/**
 * What is wrong with the engine that a receipt's decisions name, for the build and the list of tested engines; null
 * when nothing is.
 */
export declare function engineProblem(claims: Record<string, unknown>, build: TestBuild, engines: ReadonlyArray<ListedEngine> | undefined): string | null;
/**
 * What is wrong with where a receipt is served (OBT-CHK-7.5-02: its address and its status list on the origin of its
 * `iss`); null when nothing is.
 */
export declare function domainProblem(claims: Record<string, unknown>): string | null;
/**
 * The first run (OBT-CHK-7.5-04): each answer against its sale, with the reference checker, a test issuer list and
 * the issuer's own document in hand. It names two receipts for the issuer to revoke.
 */
export declare function runFirst(options: RunOptions & { engines?: ReadonlyArray<ListedEngine>; fetchAddress?: (url: string, accept: string) => Promise<AddressAnswer> }): Promise<FirstRun>;
/**
 * The second run (OBT-CHK-7.5-05): one item for every receipt of the first run. Each is the same receipt (by its
 * SHA-256), read from a status list whose time is after the time of the first run; the two named ones pass when they
 * read as revoked, every other one when it reads as in the first run.
 */
export declare function runSecond(options: RunOptions & { first: FirstRun }): Promise<SecondRun>;
/**
 * What breaks an answer of runFirst for `set`, as texts. It cannot hold that the run was made: the answer is plain
 * data.
 */
export declare function validateFirstRun(first: unknown, set: LoadedTestSet): string[];
/** What breaks an answer of runSecond after `first`, as texts. */
export declare function validateSecondRun(second: unknown, first: FirstRun): string[];

// ---------------------------------------------------------------- the report (OBT-CHK-7.5-07)
// What a sealed report says: the issuer runs the runner and seals its own report. A sealed report is the issuer's
// own statement; it is no proof that the runs were made. Whoever lists the issuer runs the runner again.
export declare const REPORT_FORMAT: 'obt-issuer-test-report/v0';
export declare const REPORT_JWS_TYPE: 'obt-issuer-test-report+jws';
export declare const RUNNER: Readonly<{ name: '@openbusinesstrust/issuer-test'; version: string }>;
export declare const MAX_SEAL_CHAIN: 5;

/** The kinds of credential that a report is of. */
export declare const REPORT_KINDS: readonly ['receipt', 'key'];

export interface TestReport {
  format: 'obt-issuer-test-report/v0';
  /** The issuer, with the certificate policy OIDs of its seals as its answers name them (OBT-CHK-7.5-07). */
  issuer: TestIssuer & { seal_policies: string[] };
  kind: 'receipt';
  facts: [];
  build: TestBuild;
  test_set: { version: string; sha256: string };
  /** The SHA-256 of the receipt's type metadata file that the first run read. */
  type_metadata: { sha256: string };
  /**
   * Each root certificate of the time-stamp provider that the issuer named, with the number of receipts whose stamp
   * ends at it.
   */
  time_stamp_authorities: Array<{ sha256: string; stamps: number }>;
  runner: { name: string; version: string };
  run_1: FirstRun;
  run_2: SecondRun | null;
  time: string;
  /** true only when both runs pass. */
  pass: boolean;
}
/**
 * The report of a test, from the two runs (`second` null when the second run was not made: the issuer then does not
 * pass).
 */
export declare function reportOf(options: { answers: LoadedAnswers; set: LoadedTestSet; first: FirstRun; second?: SecondRun | null; now: Date }): TestReport;
/**
 * What breaks a report for `set`, as texts: an empty list when it has its form, its runs are runs of this set and of
 * its issuer, and its `pass` is what its runs say.
 */
export declare function validateReport(report: unknown, set: LoadedTestSet): string[];
/**
 * Seals a report: a compact JWS (ES256, the `typ` of a report, `x5c`). `sign` is the issuer's own and answers 64 bytes;
 * this package holds no key.
 */
export declare function sealReport(report: TestReport, seal: { set: LoadedTestSet; sign: (bytes: Uint8Array) => Promise<Uint8Array> | Uint8Array; x5c: string[] }): Promise<string>;
export type SealedReportCode = 'not_compact' | 'bad_header' | 'bad_signature' | 'not_a_report' | 'signer';
/**
 * Reads a sealed report: its header, the signature of the first certificate of `x5c`, its form, and its signer vetted
 * now under the name of the report's own issuer. `ok` says that the holder of that seal states this report.
 */
export interface SealedReportReader {
  trustAnchors?: Uint8Array[]; trustAnchorIssuers?: ReadonlyArray<readonly string[] | null | undefined>;
  /**
   * The seal policies of each issuer under each authority (Part 3 OBT-RCP-10-08): only those of the report's own issuer
   * are read.
   */
  trustAnchorPolicies?: ReadonlyArray<Record<string, string[]> | null | undefined>;
  revocationLists?: Uint8Array[]; fetchCrl?: (uri: string) => Promise<Uint8Array>; now?: Date; subtle?: SubtleCrypto;
}
export declare function checkSealedReport(jws: unknown, options: SealedReportReader & { kind?: 'receipt'; set: LoadedTestSet }): Promise<{ ok: true; report: TestReport; detail: string } | { ok: false; code: SealedReportCode; detail: string }>;
/**
 * The same, for a report of Business Keys: it names no test set. A report of receipts is `not_a_report` here, and the
 * other way round.
 */
export declare function checkSealedReport(jws: unknown, options: SealedReportReader & { kind: 'key' }): Promise<{ ok: true; report: KeyTestReport; detail: string } | { ok: false; code: SealedReportCode; detail: string }>;

// ---------------------------------------------------------------- the Business Key test (OBT-CHK-7.5-06)
// The issuer makes two keys for its own business, each stating the facts that it asks to be listed for. The runner
// checks each key as issued, reads the public sources of the facts that one answers (VIES, GLEIF), and names one key;
// the issuer cancels it, and a second run reads both keys again from status lists signed after the first run.
export declare const KEY_ANSWERS_FORMAT: 'obt-issuer-test-key-answers/v0';
export declare const KEY_COUNT: 2;
export declare const KEY_IDS: readonly ['key-1', 'key-2'];
/** Part 1 OBT-KEY-9-01: a cancelled key reads `invalid`. */
export declare const CANCELLED_KEY_STATUS: 'invalid';
/** The GLEIF values of an LEI that holds (Part 1 Annex A.3). */
export declare const GLEIF_HOLDS: Readonly<{ entity_status: 'ACTIVE'; registration_status: 'ISSUED' }>;
/** 7.5-06: a key of the test is issued at most this many seconds (one day) before the first run. */
export declare const KEY_ISSUED_WITHIN_S: 86400;
/**
 * The checks of a key in the first run, in their order (checker, issuer, claims and apart when no claims were read).
 * `answered` fails when a public source gave no answer, and only then: a run that fails only it fails for want of an
 * answer (Part 5 OBT-REG-6-05).
 */
export declare const KEY_FIRST_CHECKS: readonly ['checker', 'issuer', 'facts', 'own', 'domain', 'answered', 'sources', 'fresh', 'apart'];
/**
 * The identifiers of a business that a key can state, each a member of `business`: the answers name those of the
 * issuer's own business.
 */
export declare const KEY_IDENTIFIERS: readonly ['tax_id', 'vat_id', 'euid', 'lei'];
/** The members that every key states (Part 1 OBT-KEY-5.3-01 to 5.3-03): the facts of the answers hold them. */
export declare const KEY_MEMBERS_STATED: readonly ['business.country', 'business.legal_form', 'business.name'];
/**
 * What GLEIF answers for an LEI: its entity status, its registration status and its jurisdiction (ISO 3166-1, or ISO
 * 3166-2).
 */
export interface GleifAnswer { entity_status: string; registration_status: string; jurisdiction: string }
/** What `readGleif` answers when GLEIF holds no such LEI: an answer, and the LEI fails `sources` (7.5-06 (7)). */
export interface GleifNoSuchLei { found: false }
/** The identifiers of the issuer's own business that its keys state: 1 to 4, among them the one that its seal names. */
export interface KeyIdentifiers { tax_id?: string; vat_id?: string; euid?: string; lei?: string }
/**
 * The issuer of a Business Key test: its legal name, its seal's organizationIdentifier, and whether its own seal is
 * qualified.
 */
export interface KeyTestIssuer { name: string; organization_identifier: string; seal_qualified: boolean }

/**
 * The answers file of an issuer of Business Keys (`answers.json` in its answers folder). Each file is named by its path
 * in the folder.
 */
export interface KeyAnswers {
  format: 'obt-issuer-test-key-answers/v0';
  issuer: KeyTestIssuer;
  identifiers: KeyIdentifiers;
  /** OBT-CHK-7.5-01: the software that issues the keys. */
  build: { software: { name: string; version: string } };
  test_authority: string;
  seal_policies: string[];
  /** The facts that the issuer asks to be listed for: names of the issuer list's facts, each once. */
  facts: string[];
  /**
   * OBT-CHK-7.5-09: 1 to MAX_STANDBY_FILES files, each once, as for receipts (`Answers.standby`): for each seal that
   * signs the issuer's test status lists of keys, the body that it would upload to the OBT host for it.
   */
  standby: string[];
  /** The two keys as issued, each a file of an SD-JWT with every disclosure and no KB-JWT. */
  keys: [string, string];
}
/**
 * The answers of an issuer of Business Keys, read: `authority` the bytes of its test authority's certificate,
 * `standby` each standby file with its text, `keys` the two keys as texts.
 */
export type LoadedKeyAnswers = Omit<KeyAnswers, 'keys' | 'standby'> & { authority: Uint8Array; standby: Array<{ file: string; body: string }>; keys: string[] };
/**
 * What breaks the form of a Business Key answers file, as texts: an empty list when it has its form. It reads no file.
 */
export declare function validateKeyAnswers(answers: unknown): string[];
/**
 * Reads a Business Key answers folder, with the safe reader of loadAnswers. A wrong argument is a TypeError; else an
 * Error that names the file.
 */
export declare function loadKeyAnswers(folder: string): LoadedKeyAnswers;
/**
 * What is wrong with the identifiers of the answers, as a text: 1 to 4 texts, among them the one that the seal names
 * (`vat_id` for `VAT`, `euid` for `NTR`); a seal that is not qualified is in the VAT form. null when they have their
 * form.
 */
export declare function identifiersProblem(issuer: KeyTestIssuer, identifiers: unknown): string | null;
/**
 * What is wrong with the business that a key names, as a text; null when it states exactly the identifiers of the
 * answers, each as they name it, the country of the seal and the issuer's name. For `business.lei`, `gleif` is what
 * GLEIF answered for it: a jurisdiction of the seal's country. With `gleifAnswered` false (GLEIF gave no answer, the
 * check `answered`), the jurisdiction is not judged.
 */
export declare function ownBusinessProblem(answers: { issuer: KeyTestIssuer; identifiers: KeyIdentifiers }, claims: Record<string, unknown> | null | undefined, gleif?: Partial<GleifAnswer> | GleifNoSuchLei | null, options?: { gleifAnswered?: boolean }): string | null;

/** What a run read of a key. `key_sha256` is the SHA-256 of the issuer-signed JWT. */
export interface KeyRead { verdict: string; complete: boolean; status: string | null; status_list_iat: number | null; key_sha256: string }
export type KeyFirstRunItem = { id: string; pass: boolean; checks: RunCheck[] } & KeyRead;
export interface KeyFirstRun {
  run: 1; kind: 'key'; time: string; issuer: string; type_metadata_sha256: string; facts: string[]; items: KeyFirstRunItem[]; named: string[];
  /**
   * OBT-CHK-7.5-09: the standby check, as in the first run of receipts (`FirstRun.standby`), on the seals of the status
   * lists of keys that the run read.
   */
  standby: { pass: boolean; checks: RunCheck[] };
  pass: boolean;
}
export type KeySecondRunItem = { id: string; named: boolean; pass: boolean; checks: RunCheck[] } & KeyRead;
export interface KeySecondRun { run: 2; kind: 'key'; time: string; issuer: string; items: KeySecondRunItem[]; pass: boolean }
export interface KeyRunOptions {
  answers: LoadedKeyAnswers; now: Date;
  /** The bytes of the Business Key's type metadata file. */
  typeMetadata: Uint8Array;
  fetchStatusList?: (uri: string) => Promise<string>; fetchCrl?: (uri: string) => Promise<Uint8Array>; subtle?: SubtleCrypto;
}
/**
 * The first run: each key as issued, with the reference checker and a test list that names the issuer for Business
 * Keys with its facts; then the public sources. `readVies(vatId)` answers `{ valid }`, `readGleif(lei)` answers a
 * GleifAnswer, or GleifNoSuchLei; anything else, a throw included, is no answer. A source is read again, `wait(60000)`
 * after the last read, up to 4 reads in all, while it gives no answer; then the key fails its check `answered`
 * (7.5-06 (6)). `wait` is a timer by default. Each status list is read once a run.
 */
export declare function runKeyFirst(options: KeyRunOptions & { readVies?: (vatId: string) => Promise<{ valid: boolean }>; readGleif?: (lei: string) => Promise<GleifAnswer | GleifNoSuchLei>; wait?: (ms: number) => Promise<void> }): Promise<KeyFirstRun>;
/**
 * The second run, after the issuer cancelled the named key: both keys again, from status lists signed after the first
 * run.
 */
export declare function runKeySecond(options: KeyRunOptions & { first: KeyFirstRun }): Promise<KeySecondRun>;
export declare function validateKeyFirstRun(first: unknown): string[];
export declare function validateKeySecondRun(second: unknown, first: KeyFirstRun): string[];

export interface KeyTestReport {
  format: 'obt-issuer-test-report/v0';
  issuer: TestIssuer & { seal_policies: string[] };
  kind: 'key';
  facts: string[];
  build: { software: { name: string; version: string } };
  /** A key is tested on its own: no test set. */
  test_set: null;
  type_metadata: { sha256: string };
  /** A key carries no time stamp. */
  time_stamp_authorities: [];
  runner: { name: string; version: string };
  run_1: KeyFirstRun;
  run_2: KeySecondRun | null;
  time: string;
  pass: boolean;
}
/**
 * The report of the Business Key test, from the two runs (`second` null when it was not made: the issuer then does not
 * pass).
 */
export declare function keyReportOf(options: { answers: LoadedKeyAnswers; first: KeyFirstRun; second?: KeySecondRun | null; now: Date }): KeyTestReport;
/**
 * What breaks a report of Business Keys, as texts: an empty list when it has its form and its `pass` is what its runs
 * say.
 */
export declare function validateKeyReport(report: unknown): string[];
/** Seals a report of Business Keys; it names no test set. */
export declare function sealReport(report: KeyTestReport, seal: { sign: (bytes: Uint8Array) => Promise<Uint8Array> | Uint8Array; x5c: string[] }): Promise<string>;
