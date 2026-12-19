/**
 * 🔒 The codes of the OBT host's answers (src/host.mjs: acceptStatusListUpload, acceptStandbyCertificateUpload,
 * standbyCopyOf) are the codes that its row of Part 6 Annex A names, code for code. The codes are read from the source
 * itself: each `refuse(...)` names its code as a string, or passes on a refusal of signerRefusal, whose codes are
 * strings too; and an answer's `code` is built only by a `refuse` (a `code` in any other object is a string, read too;
 * an object spread is only the options of a call, so no answer passes on a code it did not name).
 * A code that the host gains or loses changes Part 6 in the same change, and the other way.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, it, expect } from 'vitest';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** Part 6 where it is: in `spec/` beside the packages, or in a `spec/` folder deeper in the tree. */
const PART6 = ((): string | undefined => {
  const name = 'obt-part6-checking-and-tests.md';
  const root = path.join(HERE, '../../..');
  const docs = path.join(root, 'docs');
  const under = fs.existsSync(docs) ? fs.readdirSync(docs).map((d) => path.join(docs, d, 'spec', name)) : [];
  return [path.join(root, 'spec', name), ...under].find((f) => fs.existsSync(f));
})();
const ROW = '| The OBT host\'s upload checks ';
const CODES_AT = 'the codes of its answers: ';

/** The codes of the host's answers, as its source names them; `notLiteral` lists each place that names one otherwise. */
function hostCodes(): { codes: string[]; notLiteral: string[]; passedOn: number; builders: number } {
  const file = path.join(HERE, '../src/host.mjs');
  const tree = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const codes = new Set<string>();
  const notLiteral: string[] = [];
  let passedOn = 0;
  let builders = 0;
  const take = (n: ts.Node | undefined, where: string) => {
    if (n !== undefined && ts.isStringLiteral(n)) codes.add(n.text);
    else notLiteral.push(`${where}: ${n?.getText() ?? 'no code'}`);
  };
  const walk = (n: ts.Node, inRefusal: boolean, inBuilder = false) => {
    // An answer's code built any other way than through a `refuse`: an object's `code` that is no string (a helper of
    // its own, a code passed through) is named; a string `code` is one of the host's codes.
    if (ts.isShorthandPropertyAssignment(n) && n.name.text === 'code' && !inBuilder) notLiteral.push(`{ ${n.parent.getText().slice(0, 60)} }`);
    if (ts.isPropertyAssignment(n) && n.name.getText() === 'code') {
      if (ts.isStringLiteral(n.initializer)) codes.add(n.initializer.text);
      else if (!inBuilder) notLiteral.push(`code: ${n.initializer.getText().slice(0, 60)}`);
    }
    // An object spread passes on what it holds, a code too: the host spreads only the options it gives a call.
    if (ts.isObjectLiteralExpression(n) && n.properties.some((p) => ts.isSpreadAssignment(p)) && !(ts.isCallExpression(n.parent) && n.parent.arguments.includes(n))) {
      notLiteral.push(`a spread outside the options of a call: ${n.getText().slice(0, 60)}`);
    }
    const builder = ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === 'refuse';
    if (builder) builders += 1;
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'refuse') {
      const [first] = n.arguments;
      // `refuse(...signerNo)`: a refusal of signerRefusal, read below. Else (status, code, detail), or (code, detail)
      // for standbyCopyOf, whose answers carry no status.
      if (first !== undefined && ts.isSpreadElement(first)) {
        if (first.expression.getText() === 'signerNo') passedOn += 1;
        else notLiteral.push(`refuse(${n.arguments.map((a) => a.getText()).join(', ')})`);
      } else take(n.arguments.length === 3 ? n.arguments[1] : n.arguments[0], n.getText().slice(0, 60));
    }
    if (inRefusal && ts.isReturnStatement(n) && n.expression !== undefined && !(n.expression.kind === ts.SyntaxKind.NullKeyword)) {
      const e = n.expression;
      if (ts.isArrayLiteralExpression(e)) take(e.elements[1], `signerRefusal: ${e.getText().slice(0, 60)}`);
      else notLiteral.push(`signerRefusal returns ${e.getText().slice(0, 60)}`);
    }
    const into = inRefusal || (ts.isFunctionDeclaration(n) && n.name?.text === 'signerRefusal');
    n.forEachChild((c) => walk(c, into, inBuilder || builder));
  };
  walk(tree, false);
  return { codes: [...codes].sort(), notLiteral, passedOn, builders };
}

/** The codes that the host's row of Part 6 Annex A names, in its order. */
function rowCodes(part6: string): string[] {
  const rows = part6.split('\n').filter((l) => l.startsWith(ROW));
  if (rows.length !== 1) throw new Error(`Part 6 has ${rows.length} rows of the OBT host's upload checks`);
  const at = rows[0]!.indexOf(CODES_AT);
  if (at < 0) throw new Error(`the host's row of Part 6 does not say "${CODES_AT.trim()}"`);
  const cell = rows[0]!.slice(at + CODES_AT.length).split(' | ')[0]!;
  return [...cell.matchAll(/`([a-z_]+)`/g)].map((m) => m[1]!);
}

describe('🔒 the codes of the OBT host\'s answers are the codes of its row of Part 6 Annex A', () => {
  it('Part 6 is in reach, with one row of the host that names its codes', () => {
    expect(PART6, 'obt-part6-checking-and-tests.md beside the packages').not.toBeUndefined();
    expect(rowCodes(fs.readFileSync(PART6!, 'utf8')).length).toBeGreaterThan(0);
  });
  it('the host names each code as a string, and passes on only the refusals of signerRefusal', () => {
    const { notLiteral, passedOn, builders } = hostCodes();
    expect(notLiteral).toEqual([]);
    // The two upload checks each pass on the refusal of their signer.
    expect(passedOn).toBe(2);
    // One `refuse` for each of the three answers (the two uploads and standbyCopyOf).
    expect(builders).toBe(3);
  });
  it('code for code: each code the host answers is in the row, and each code of the row is one the host answers', () => {
    const row = rowCodes(fs.readFileSync(PART6!, 'utf8'));
    expect(new Set(row).size, 'each code once').toBe(row.length);
    expect([...row].sort(), 'in the order of the alphabet').toEqual(row);
    expect(row).toEqual(hostCodes().codes);
  });
});
