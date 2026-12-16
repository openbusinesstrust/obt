/**
 * OBT Part 7, OBT-PT-3-08: a receipt's `mention` is AT's words for the code alone; or those words, " - " and a citation
 * of a provision the decision cites; or "Isento de IVA ao abrigo do " or "Isento " and such a citation (the per-número
 * sentence an invoice prints for an Art. 9.º line). Nothing follows the citation. The yes-cases are the texts an
 * invoice prints (the exemption codes' printed reasons and the Art. 9.º sentences); the no-cases are words after a
 * citation, and a citation of an article the decision does not cite.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceiptClaims, RECEIPT_ANNEXES } from '../receiptCheck.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
/** The spec's `receipt-v0` folder: the first `spec/receipt-v0` with a vectors file, at most three folders down. */
function specReceiptDir(): string {
  let level = [ROOT];
  for (let depth = 0; depth < 3; depth += 1) {
    for (const dir of level) {
      const candidate = path.join(dir, 'spec', 'receipt-v0');
      if (fs.existsSync(path.join(candidate, 'vectors.json'))) return candidate;
    }
    level = level.flatMap((dir) => fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules')
      .map((e) => path.join(dir, e.name)));
  }
  throw new Error('no spec/receipt-v0/vectors.json under the repository');
}
type Law = { act: string; article: string; reading?: string };
const base = (JSON.parse(fs.readFileSync(path.join(specReceiptDir(), 'vectors.json'), 'utf8')) as { valid: { claims: { obt: { decisions: Array<{ law: Law[]; pt: Record<string, unknown> }> } } }[] }).valid[0].claims;

/** The OBT-PT-3-08 failures of the example receipt with this code, mention and law on its first decision. */
function mentionFailures(code: string, mention: string, law: Law[]): string[] {
  const c = structuredClone(base);
  c.obt.decisions[0].pt = { ...c.obt.decisions[0].pt, saft_exemption_code: code, mention };
  c.obt.decisions[0].law = law;
  // A category the code goes with (Annex B): one with no customer liable where the code has one, so the code's own
  // words are read; a decision of category AE carries the words for a customer who is liable, whatever its code.
  const d = c.obt.decisions[0] as Record<string, unknown>;
  const kind = categoryOf(code);
  d.vat_category = kind;
  // The decision in the form of that category (the schema's conditions; the example's own decision is AE): the
  // supplier is liable, the reason code is the one Annex B gives the category, and O has no rate.
  if (kind !== 'AE') {
    d.liability = { who: 'supplier' };
    const vatex = RECEIPT_ANNEXES.PT.exemption_codes[code]?.categories[kind];
    if (vatex) d.vatex = vatex;
    else delete d.vatex;
  }
  if (kind === 'O') delete d.rate;
  const failures = checkReceiptClaims(c).failures;
  // No rule reads a decision that the schema refuses (OBT-RCP-5.1-12): the schema takes this one.
  expect(failures.filter((f) => f.startsWith('schema')), `${code}: ${mention}`).toEqual([]);
  return failures.filter((f) => f.startsWith('OBT-PT-3-08'));
}
const civa = (article: string): Law => ({ act: 'PT-CIVA', article });
function categoryOf(code: string): string {
  const kinds = Object.keys(RECEIPT_ANNEXES.PT.exemption_codes[code]?.categories ?? { AE: null });
  return kinds.find((k) => k !== 'AE') ?? 'AE';
}

describe('OBT-PT-3-08: the mention, in the forms an invoice prints', () => {
  it('takes each printed reason of the exemption codes, with the law it cites', () => {
    const cases: Array<[string, string, Law[]]> = [
      ['M05', 'Isento artigo 14.º do CIVA', [civa('14.º n.º 1 a)')]],
      ['M10', 'IVA – regime de isenção - Art.º 53.º do CIVA', [civa('53.º n.º 1')]],
      ['M16', 'Isento artigo 14.º do RITI', [{ act: 'PT-RITI', article: '14.º n.º 1 a)' }]],
      ['M19', 'Outras isenções - Lei n.º 10-A/2022, de 28 de abril', [{ act: 'PT-LEI-10-A-2022', article: '2.º' }]],
      ['M30', 'IVA - autoliquidação - Art.º 2.º n.º 1 al. i) do CIVA', [civa('2.º n.º 1 i)')]],
      ['M35', 'IVA - autoliquidação - Art.º 2.º n.º 1 al. j) - verba 2.42', [civa('2.º n.º 1 j)')]],
      ['M40', 'IVA - autoliquidação - art.º 6.º n.º 6 al. a) do CIVA', [civa('6.º n.º 6 a)')]],
      ['M40', 'IVA - autoliquidação - artigo 6.º', [civa('6.º n.º 6 a)')]],
      ['M42', 'IVA - autoliquidação - Decreto-Lei n.º 21/2007', [{ act: 'PT-RENUNCIA', article: '2.º' }]],
      ['M44', 'IVA – Regras específicas - artigo 6.º', [civa('6.º n.º 6 a)')]],
    ];
    for (const [code, mention, law] of cases) expect(mentionFailures(code, mention, law), `${code}: ${mention}`).toEqual([]);
  });

  it('takes the per-número sentence of an Art. 9.º line, for each número an invoice prints', () => {
    for (const [n, alinea] of [['1', ''], ['3', ''], ['11', ''], ['15', 'a'], ['15', 'b'], ['16', ''], ['17', ''], ['27', ''], ['28', '']]) {
      const mention = `Isento de IVA ao abrigo do artigo 9.º, n.º ${n}${alinea ? `, alínea ${alinea})` : ''} do CIVA`;
      expect(mentionFailures('M07', mention, [civa(`9.º n.º ${n}${alinea ? ` ${alinea})` : ''}`)]), mention).toEqual([]);
    }
  });

  it('refuses words after a citation, and a citation of a provision the decision does not cite', () => {
    const law = [civa('6.º n.º 6 a)')];
    for (const mention of [
      'IVA - autoliquidação - 6.º e qualquer outro texto, IVA incluído à taxa de 23%',
      'IVA - autoliquidação - Código do IVA, mais nada a ver',
      'IVA - autoliquidação - artigo 6.º do CIVA, IVA incluído',
      'IVA - autoliquidação - artigo 16.º do CIVA',
      'IVA - autoliquidação - artigo 6.º do RITI',
      'Isento de IVA ao abrigo do artigo 9.º, n.º 1 do CIVA',
      'IVA - autoliquidação - Decreto-Lei n.º 21/2007',
    ]) expect(mentionFailures('M40', mention, law), mention).toHaveLength(1);
  });
});
