/**
 * Builds the hosted Privacy Policy and Terms pages from `src/content/legal.json`.
 * Plain CommonJS so both `node scripts/build-legal.js` and Jest can load it.
 */

const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const STYLE = `
  :root { color-scheme: light dark; }
  body { font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; margin: 0; background: #f6f7fb; color: #0e1220; }
  main { max-width: 42rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
  h1 { font-size: 1.75rem; margin: 0 0 .25rem; }
  h2 { font-size: 1.15rem; margin: 2rem 0 .25rem; }
  p { margin: .5rem 0; }
  .meta { color: #555c73; font-size: .9rem; }
  nav { margin-top: 3rem; font-size: .9rem; }
  a { color: #2455d6; }
  @media (prefers-color-scheme: dark) {
    body { background: #0a0d18; color: #f1f3fa; }
    .meta { color: #a3aac2; }
    a { color: #6c9cff; }
  }`;

/** One page. `contactEmail` is optional so tests and previews can build without one. */
function renderPage(doc, { updated, contactEmail } = {}) {
  const sections = doc.sections
    .map((s) => `    <h2>${escapeHtml(s.title)}</h2>\n    <p>${escapeHtml(s.body)}</p>`)
    .join('\n');
  const contact = contactEmail
    ? `\n    <h2>Contact</h2>\n    <p><a href="mailto:${escapeHtml(contactEmail)}">${escapeHtml(contactEmail)}</a></p>`
    : '';
  const intro = doc.intro ? `\n    <p>${escapeHtml(doc.intro)}</p>` : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(doc.title)} · System</title>
  <style>${STYLE}
  </style>
</head>
<body>
  <main>
    <h1>${escapeHtml(doc.title)}</h1>
    <p class="meta">System · Last updated ${escapeHtml(updated ?? '')}</p>${intro}
${sections}${contact}
    <nav><a href="/privacy.html">Privacy Policy</a> · <a href="/terms.html">Terms of Service</a></nav>
  </main>
</body>
</html>
`;
}

/** The whole site as `{ 'privacy.html': '...', ... }`. */
function buildSite(legal, { contactEmail } = {}) {
  const options = { updated: legal.updated, contactEmail };
  const privacy = renderPage(legal.privacy, options);
  return {
    'privacy.html': privacy,
    'terms.html': renderPage(legal.terms, options),
    // The privacy policy is the page the stores link to, so the site root shows it too.
    'index.html': privacy,
  };
}

module.exports = { buildSite, renderPage, escapeHtml };
