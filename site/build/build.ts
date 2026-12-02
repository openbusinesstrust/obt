/**
 * Writes the landing page in each language (obtSite.ts): site/index.html (English), site/pt/index.html and
 * site/es/index.html. Run after any change to the site's sources or words, the checker package, its fixtures, the
 * receipt rules, the receipt view or its words, implementations.json or a report:
 *
 *   cd packages/receipt-rules && npm ci && npx tsx <the site folder>/build/build.ts
 *
 * With `--check` it writes nothing and fails when a committed page was not built from today's inputs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { buildObtSite, siteInputsSha256Of, SITE_PAGES, type SiteLang } from './obtSite.js';

const check = process.argv.includes('--check');
let stale = 0;
for (const lang of Object.keys(SITE_PAGES) as SiteLang[]) {
  const page = SITE_PAGES[lang];
  const { html, inputsSha256 } = await buildObtSite(lang);
  if (check) {
    const committed = fs.existsSync(page) ? siteInputsSha256Of(fs.readFileSync(page, 'utf8')) : null;
    // The inputs line, not the bytes: a minified bundle may name its locals differently in another checkout.
    if (committed !== inputsSha256) {
      console.error(`${page} is not today's: it names ${committed ?? 'no inputs'}, today's inputs are ${inputsSha256}. Build it again.`);
      stale += 1;
    } else console.log(`${page} is today's (inputs sha256 ${inputsSha256})`);
  } else {
    fs.mkdirSync(path.dirname(page), { recursive: true });
    fs.writeFileSync(page, html);
    console.log(`wrote ${page} (${Math.round(html.length / 1024)} KB, inputs sha256 ${inputsSha256})`);
  }
}
if (stale) process.exit(1);
