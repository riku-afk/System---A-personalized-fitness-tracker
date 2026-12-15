/* eslint-disable @typescript-eslint/no-require-imports */
// Writes the hosted legal pages to `site/`. Usage:
//   LEGAL_CONTACT_EMAIL=you@example.com npm run build:legal
// Then deploy with `npx firebase deploy --only hosting --project <id>`.
const fs = require('node:fs');
const path = require('node:path');

const { buildSite } = require('./legal-site');
const legal = require('../src/content/legal.json');

const contactEmail = process.env.LEGAL_CONTACT_EMAIL?.trim();
if (!contactEmail) {
  console.error(
    'Set LEGAL_CONTACT_EMAIL to the address users should write to.\n' +
      'A privacy policy needs a contact, and the app stores check for one.',
  );
  process.exit(1);
}

const outDir = path.join(__dirname, '..', 'site');
fs.mkdirSync(outDir, { recursive: true });
for (const [name, html] of Object.entries(buildSite(legal, { contactEmail }))) {
  fs.writeFileSync(path.join(outDir, name), html);
  console.log('wrote site/' + name);
}
