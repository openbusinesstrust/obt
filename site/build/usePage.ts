/**
 * THE "USE IT" PAGE (/use/): the six packages on npm, read from their own package.json in the public tree, so the page
 * says what npm says. Each package gets its npm description, whole, and a link to its npm page. The page names no
 * version: npm holds the versions, and a version the tree has bumped may not be out yet.
 */
import fs from 'node:fs';
import path from 'node:path';

/** The packages in the order a visitor needs them: check, then sign, then data, then test. */
export const USE_PACKAGES: readonly string[] = [
  'packages/obt-checker', 'packages/receipt-rules', 'packages/obt-spec-data', 'packages/obt-test-kit',
  'packages/obt-vat-conformance', 'packages/obt-issuer-test',
];

interface UsePackage { name: string; line: string; folder: string }

/** Each package's name and line, from its package.json; a package that is private or nameless stops the build. */
export function usePackagesOf(root: string): UsePackage[] {
  return USE_PACKAGES.map((folder) => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, folder, 'package.json'), 'utf8')) as { name?: string; description?: string; private?: boolean };
    if (!pkg.name || pkg.private === true || !pkg.description) throw new Error(`${folder}: a package of the Use it page needs a name, a description and no "private"`);
    return { name: pkg.name, line: pkg.description.trim(), folder };
  });
}

/** The page's Markdown, which is also its twin at /use/index.md. */
export function useIndexMd(root: string, origin: string, repository: string): string {
  const pkgs = usePackagesOf(root);
  return [
    '# Use it',
    '',
    `Six packages on npm, free to use: Apache 2.0 (the law texts they quote keep their own terms). Their code is on GitHub: ${repository}.`,
    '',
    '## Start here',
    '',
    `Check one receipt in ten minutes, with [the start guide](${repository}/blob/main/START.md). In an empty folder:`,
    '',
    '```sh',
    'npm init -y',
    `npm install ${pkgs[0].name} ${pkgs.find((p) => p.folder === 'packages/obt-spec-data')?.name ?? ''}`.trim(),
    '```',
    '',
    '## The packages',
    '',
    ...pkgs.map((p) => `- [\`${p.name}\`](https://www.npmjs.com/package/${p.name}): ${p.line} [Its README](${repository}/tree/main/${p.folder}#readme).`),
    '',
    `The specification they implement: [${origin}/spec/](${origin}/spec/).`,
    '',
  ].join('\n');
}
