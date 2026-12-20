/**
 * The reader's guide of the spec site: for each page, a few plain sentences ("In short"), what the part proves (the
 * start page's table), and one drawing of its flow; on the start page, a reading path for each role. It adds no rule:
 * each sentence restates the part's own executive summary or scope, and the part's text governs.
 *
 * The drawings are plain SVG made here, inline in the page (the page's CSP loads nothing; an inline <svg> is markup,
 * not an image). Their colours come from the page's own style through classes, never a style attribute.
 */
import { esc } from './specMarkdown.js';

/** A drawing: boxes from left to right, each arrow between two boxes with its words. */
export interface Flow {
  /** Two to four boxes. A `\n` breaks a box's words into two lines. */
  boxes: readonly string[];
  /** One label per arrow: `boxes.length - 1` of them. */
  arrows: readonly string[];
  /** One sentence under the drawing; it also names the drawing for a screen reader. */
  caption: string;
}

export interface PageGuide {
  /** Two to four short sentences: what the page is about, for a reader who reads nothing else. */
  short: readonly string[];
  /** For a part on the start page: what it proves, in one line. */
  proves?: string;
  flow?: Flow;
}

/** By the slug of the page (specSite.ts SPEC_PAGES). Every page has one: `specGuide.test` holds it. */
export const SPEC_GUIDE: Readonly<Record<string, PageGuide>> = {
  'part-0': {
    short: [
      'Before an AI agent relies on a deal, it needs three answers: who is this business, may this agent act for it, and is the VAT on the sale right?',
      'OBT answers each with a credential built on the EU wallet standards: a Business Key, an Agent Permit and a Compliance Receipt, and a way to show them in a machine call.',
      'It states facts with their date and their source, never a rating. Anyone checks a credential for free, without asking its issuer.',
    ],
    proves: 'How the parts fit, and the principles every part keeps',
    flow: {
      boxes: ['Issuer', 'Business', 'Agent', 'Checker'],
      arrows: ['checks, seals', 'signs for', 'shows in a call'],
      caption: 'An issuer checks a business; the business acts through its agent; a checker tests what the agent shows, without asking the issuer.',
    },
  },
  'part-1': {
    short: [
      'A Business Key is a signed card that says who a business is: its country, legal form, name and identifiers, and facts such as "VAT number valid", each with its date and source.',
      'The business holds it and shows only the facts it chooses. A sole trader\'s name and tax numbers stay hidden until they show them.',
      'A checker confirms it against the issuer\'s status list, for free, and never asks the issuer.',
    ],
    proves: 'Who the business is: checked facts, each with its date and source',
    flow: {
      boxes: ['Register', 'Issuer', 'Business Key', 'Checker'],
      arrows: ['read by', 'issues', 'shown to'],
      caption: 'The issuer checks each fact at its source; the business shows the key; the checker reads only the status list.',
    },
  },
  'part-2': {
    short: [
      'Inside the business\'s own software, a private mandate says what its agent may agree. The mandate is never sent, and the other side never sees it.',
      'An agent outside that software shows an Agent Permit: whom it acts for, which acts, until when. A permit holds no amount.',
      'A person approves a mandate version with a passkey. Silence is never a yes: with no approval in time, nothing is signed.',
    ],
    proves: 'That this agent may act for the business: which acts, until when',
    flow: {
      boxes: ['Business', 'Agent Permit', 'Agent', 'Checker'],
      arrows: ['signs', 'held by', 'presents'],
      caption: 'The mandate stays inside the business. The permit names whom the agent acts for, which acts and until when, and no amount.',
    },
  },
  'part-2-mandate-profile': {
    short: [
      'An agent\'s mandate (Part 2) is written in a closed profile of ODRL, the W3C policy language.',
      'This page holds that profile, clause by clause, against the ODRL Profile Best Practices of the W3C community group, so that other ODRL tools read a mandate the same way.',
    ],
  },
  'part-3': {
    short: [
      'A Compliance Receipt is a signed statement about one invoice, credit note or debit note: the VAT treatment decided, the law behind it, the facts checked and what the tax authority answered.',
      'The issuer of the document seals it. The seller and the buyer hold it, and any checker tests it against the invoice in hand.',
      'It never replaces the invoice, and it does not bind a tax authority. A public status list says when not to rely on it.',
    ],
    proves: 'That the VAT of one invoice was decided by a named rule, under named law',
    flow: {
      boxes: ['Invoice', 'Issuer', 'Receipt', 'Checker'],
      arrows: ['VAT decided by', 'seals', 'tested with the invoice'],
      caption: 'The receipt names the rule and the law; the checker tests it against the invoice in hand.',
    },
  },
  'part-4': {
    short: [
      'Present shows a Business Key or an Agent Permit inside a machine call: HTTP, MCP or A2A.',
      'Each call carries a fresh signature over the request, so a copy of the call cannot be sent again.',
      'The receiver checks who calls first, then each deal step the call carries.',
    ],
    proves: 'That the caller holds the key it shows, in this call',
    flow: {
      boxes: ['Agent', 'Receiver', 'Answer'],
      arrows: ['call, signed now', 'checks, then answers'],
      caption: 'The signature covers this request and a fresh nonce, so a replayed call is refused.',
    },
  },
  'part-5': {
    short: [
      'A checker relies on a receipt or a Business Key only when its seal chains to an authority that the OBT issuer list names for that issuer.',
      'The list is signed, keeps its history, and every list ever issued stays online, so a receipt is checked against the list of its own time.',
      'The rules of admission are public: an issuer passes the issuer test before it is listed.',
    ],
    proves: 'Which issuers a checker trusts, for which credentials, since when',
    flow: {
      boxes: ['List operator', 'Issuer list', 'Issuer', 'Checker'],
      arrows: ['signs', 'names', 'trusted by'],
      caption: 'A checker trusts a seal only when the signed list names its issuer for that kind of credential.',
    },
  },
  'part-6': {
    short: [
      'How to check a receipt, a Business Key or an Agent Permit, step by step, with one of four answers: valid, unknown issuer, do not rely, or not valid.',
      'A checker stops at the first step that fails, and never asks the issuer.',
      'Test vectors give the expected answer of every rule, and VAT test sets let any VAT engine show its answers.',
    ],
    proves: 'That a checker, or a VAT engine, gives the expected answers',
    flow: {
      boxes: ['Credential', 'Checker', 'Verdict'],
      arrows: ['each step in order', 'one of four'],
      caption: 'Valid, unknown issuer, do not rely, or not valid. Test vectors give each step its expected answer.',
    },
  },
  'part-7': {
    short: [
      'The other parts name no country. Where a rule needs one country\'s value, such as its document kinds or its exemption codes, it reads it from that country\'s annex.',
      'Each annex fills the same slots, in words and in one machine-readable file that one schema checks.',
      'Portugal, Spain, Germany and France have their annexes today.',
    ],
    proves: 'Which national value a rule reads, and where',
    flow: {
      boxes: ['A rule of a part', 'Country annex', 'Checker'],
      arrows: ['reads a slot', 'one file, one schema'],
      caption: 'A second country is a new annex, never a change of the parts.',
    },
  },
  'part-7-pt': {
    short: [
      'Portugal\'s values for the slots of Part 7: its document kinds, its exemption codes and their table, its regions, its withholding, and the sources of a Business Key\'s facts.',
      'Its machine-readable twin is the file a checker reads.',
    ],
  },
  'part-7-es': {
    short: [
      'Spain\'s values for the slots of Part 7: its invoice types, the AEAT\'s exemption codes and their EU categories, its acts and the form of an article, its withholding, and the sources of a Business Key\'s facts.',
      'Its machine-readable twin is the file a checker reads.',
    ],
  },
  'part-7-de': {
    short: [
      'Germany\'s values for the slots of Part 7: its document kinds, the Umsatzsteuergesetz\'s provisions and their EU categories, the form of an article, which number `seller.tax_id` holds, and the sources of a Business Key\'s facts.',
      'Its machine-readable twin is the file a checker reads.',
    ],
  },
  'part-7-fr': {
    short: [
      'France\'s values for the slots of Part 7: its document types, its regions, its acts and the form of an article with its LexPin path, the words an invoice carries, and its reporting regimes.',
      'Its machine-readable twin is the file a checker reads.',
    ],
  },
  'part-8': {
    short: [
      'The threats to each part, with the control that meets each, and the personal data each part holds.',
      'The worst threats are a stolen issuer key, a fake issuer, a receipt shown with another document, and a future computer that breaks today\'s signatures.',
      'A rule that serves security or privacy carries its tag: [SEC] or [PRIV].',
    ],
    proves: 'Which threats each part meets, and how',
    flow: {
      boxes: ['Threat', 'Control', 'Rule'],
      arrows: ['met by', 'written as'],
      caption: 'Each threat has a control, and each control is a rule of a part with its tag.',
    },
  },
  'part-9': {
    short: [
      'Anyone may read, use, copy and build on OBT, free of charge. The text is CC BY 4.0; the code, schemas and tests are Apache 2.0.',
      'A change to a rule comes with its test, and a new meaning comes with a new version.',
      'Only an engine or an issuer that passes the published tests may say "OBT conformant".',
    ],
    proves: 'Who may use and change OBT, and on what terms',
    flow: {
      boxes: ['Contributor', 'Change', 'New version'],
      arrows: ['signs off', 'with its test'],
      caption: 'A contributor signs off each change; a rule changes only with its test.',
    },
  },
  'part-10': {
    short: [
      'A receipt may give a LexPin beside each law it cites: a reference that pins the act, the article and the edition of the text.',
      'A reader then finds the exact words the decision rests on. What a LexPin is, and its check, is a standard of its own.',
    ],
    proves: 'Which words of which law a decision rests on',
    flow: {
      boxes: ['Law of a decision', 'LexPin', 'The exact words'],
      arrows: ['pinned by', 'names'],
      caption: 'A LexPin names the act, the article and the edition, so the words can be found again.',
    },
  },
  'part-11': {
    short: [
      'Each step of a deal is one small signed object: a quote, an offer, an order, an accept, a delivery.',
      'An accept of the other side\'s open step, or an order over a standing offer, is the agreement. Each invoice names it, so a checker links the invoice to what was agreed.',
      'What a business may agree stays private: only the signed terms cross. It is optional.',
    ],
    proves: 'Who proposed which terms, and which both accepted',
    flow: {
      boxes: ['Seller', 'Buyer', 'Agreement', 'Invoice'],
      arrows: ['quote', 'accept', 'named by'],
      caption: 'The chain of signed steps is the record of the deal; the invoice names the step that made the agreement.',
    },
  },
  'part-12': {
    short: [
      'An outline: counted facts about a business\'s sales, each with its period and source, from the receipts its issuer sealed and its signed deal steps.',
      'It is never a rating, and holds no opinion. The business shows it, or a part of it, to whom it chooses.',
    ],
    proves: 'Counted facts about past sales (an outline)',
    flow: {
      boxes: ['Receipts and steps', 'Issuer', 'Track Record'],
      arrows: ['counted by', 'gives'],
      caption: 'Facts with their period and source, never a rating.',
    },
  },
  'examples': {
    short: [
      'One made-up sale, from start to end, as files: the two Business Keys, the Agent Permit, the deal steps, the invoice, its Compliance Receipt and what a checker reads to trust them.',
      'Each file is shown signed and decoded as JSON, with the reference checker\'s answer. The page and the decoded files are made from the signed files.',
    ],
  },
  'glossary': {
    short: [
      'Every term the parts define, in one place, with the part that defines it. Where a part defines a term, that part\'s text governs.',
    ],
  },
  'open-points': {
    short: [
      'Every point that the text marks as open, by its kind, and the rules of version 1 that are a draft. The page is made from the parts.',
    ],
  },
  'rulebook-receipt': {
    short: [
      'The Compliance Receipt, written in the EU\'s template for the catalogue of attestations, beside its part (Part 3).',
    ],
  },
};

/** The reading paths of the start page: who you are, then the pages in the order to read them. */
export const READING_PATHS: ReadonlyArray<{ who: string; pages: readonly string[] }> = [
  { who: 'You build the software that sells and invoices', pages: ['part-0', 'part-1', 'part-3', 'part-11', 'part-6'] },
  { who: 'You build an agent that buys, and checks before it pays', pages: ['part-0', 'part-6', 'part-1', 'part-3', 'part-11', 'part-4'] },
  { who: 'You run an agent platform (MCP, A2A)', pages: ['part-0', 'part-2', 'part-4', 'part-11'] },
  { who: 'You want to issue the credentials', pages: ['part-0', 'part-1', 'part-3', 'part-5', 'part-7', 'part-9'] },
  { who: 'You rely on them: a bank, an auditor, a tax authority', pages: ['part-0', 'part-6', 'part-3', 'part-8', 'part-10'] },
  { who: 'You review privacy, security or the law', pages: ['part-0', 'part-8', 'part-9', 'part-10'] },
];

const BOX_W = 168;
const GAP = 120;
const BOX_H = 56;
const TOP = 30;

/** The words of a box, in one or two lines, centred. */
function boxText(x: number, words: string): string {
  const lines = words.split('\n');
  const mid = TOP + BOX_H / 2;
  const first = mid - ((lines.length - 1) * 18) / 2 + 5;
  return lines.map((l, i) => `<text class="fl-box-t" x="${x + BOX_W / 2}" y="${first + i * 18}" text-anchor="middle">${esc(l)}</text>`).join('');
}

/** The drawing of one flow, as inline SVG with its caption. `id` makes its title's id unique on the page. */
export function flowSvg(flow: Flow, id: string): string {
  if (flow.boxes.length < 2 || flow.boxes.length > 4) throw new Error(`a drawing has 2 to 4 boxes: ${id}`);
  if (flow.arrows.length !== flow.boxes.length - 1) throw new Error(`a drawing has one arrow between each two boxes: ${id}`);
  const width = flow.boxes.length * BOX_W + (flow.boxes.length - 1) * GAP;
  const height = TOP + BOX_H + 12;
  const parts: string[] = [];
  flow.boxes.forEach((b, i) => {
    const x = i * (BOX_W + GAP);
    parts.push(`<rect class="fl-box" x="${x + 1}" y="${TOP}" width="${BOX_W - 2}" height="${BOX_H}" rx="8"/>`, boxText(x, b));
    if (i < flow.arrows.length) {
      const x1 = x + BOX_W + 6;
      const x2 = x + BOX_W + GAP - 6;
      const y = TOP + BOX_H / 2;
      parts.push(
        `<line class="fl-arrow" x1="${x1}" y1="${y}" x2="${x2 - 8}" y2="${y}"/>`,
        `<path class="fl-head" d="M${x2 - 10} ${y - 6} L${x2} ${y} L${x2 - 10} ${y + 6} Z"/>`,
        `<text class="fl-arrow-t" x="${(x1 + x2) / 2}" y="${TOP - 10}" text-anchor="middle">${esc(flow.arrows[i])}</text>`,
      );
    }
  });
  const title = `${flow.boxes.map((b) => b.replace(/\n/g, ' ')).join(' → ')}. ${flow.caption}`;
  return `<figure class="flow"><svg viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="flow-${esc(id)}"><title id="flow-${esc(id)}">${esc(title)}</title>${parts.join('')}</svg><figcaption>${esc(flow.caption)}</figcaption></figure>`;
}

/** The "In short" box of a page. */
export function shortHtml(guide: PageGuide): string {
  return `<section class="short" aria-label="In short"><p class="short-h">In short</p><ul>${guide.short.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>`;
}
