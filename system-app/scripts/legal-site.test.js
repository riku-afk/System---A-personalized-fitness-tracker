/* eslint-disable @typescript-eslint/no-require-imports */
const { buildSite, renderPage, escapeHtml } = require('./legal-site');
const legal = require('../src/content/legal.json');

describe('legal site', () => {
  it('escapes text so a section cannot inject markup', () => {
    expect(escapeHtml(`<b onclick="x">Tom & 'Jerry'</b>`)).toBe(
      '&lt;b onclick=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/b&gt;',
    );
    const html = renderPage(
      { title: 'T', intro: '', sections: [{ title: '<script>', body: 'a & b' }] },
      { updated: '2026-01-01' },
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('a &amp; b');
  });

  it('builds a privacy page, a terms page and an index that matches the privacy page', () => {
    const site = buildSite(legal, { contactEmail: 'help@example.com' });
    expect(Object.keys(site).sort()).toEqual(['index.html', 'privacy.html', 'terms.html']);
    expect(site['index.html']).toBe(site['privacy.html']);
    expect(site['privacy.html']).toContain('<title>Privacy Policy · System</title>');
    expect(site['terms.html']).toContain('<title>Terms of Service · System</title>');
  });

  it('includes every section of both documents and the update date', () => {
    const site = buildSite(legal, { contactEmail: 'help@example.com' });
    for (const [file, doc] of [
      ['privacy.html', legal.privacy],
      ['terms.html', legal.terms],
    ]) {
      for (const section of doc.sections) {
        expect(site[file]).toContain(escapeHtml(section.title));
        expect(site[file]).toContain(escapeHtml(section.body));
      }
      expect(site[file]).toContain(`Last updated ${legal.updated}`);
    }
  });

  it('shows the contact address only when one is given', () => {
    expect(buildSite(legal, { contactEmail: 'help@example.com' })['privacy.html']).toContain(
      'mailto:help@example.com',
    );
    expect(buildSite(legal)['privacy.html']).not.toContain('mailto:');
  });
});
