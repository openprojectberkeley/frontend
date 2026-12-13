#!/usr/bin/env node
/*
 * Runs after react-snap. Gives every pre-rendered page a plain summary that
 * needs no JavaScript, and writes the sitemap and llms.txt from them.
 *
 * Under react-snap, src/components/Seo.jsx renders each page's summary into a
 * hidden <article data-static-summary> inside #root. Here it is lifted out of
 * #root - readers' pages hydrate without it, as they always have - and put in
 * the page's <noscript> in place of "You need to enable JavaScript", where
 * crawlers, AI tools and readers without JavaScript find it.
 *
 * Fails the build if a pre-rendered page has no summary, so a new route, or a
 * snapshot of a link that should not be a page, is caught here.
 *
 * Also writes robots.txt, which names the sitemap by the site's address.
 */
const fs = require('fs');
const path = require('path');

const BUILD = path.join(__dirname, '..', 'build');

// The site's address: from the environment if the build was given one there,
// as react-scripts does, otherwise from .env.
function siteUrl() {
  if (process.env.REACT_APP_SITE_URL) return process.env.REACT_APP_SITE_URL;

  const env = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
  const match = env.match(/^REACT_APP_SITE_URL=(.+)$/m);
  if (!match) throw new Error('static-html: no REACT_APP_SITE_URL in .env');
  return match[1].trim();
}

const SITE_URL = siteUrl();

const NOSCRIPT = /<noscript>\s*You need to enable JavaScript to run this app\.\s*<\/noscript>/;
const SUMMARY = /<article\b[^>]*\bdata-static-summary(?:="[^"]*")?[^>]*>([\s\S]*?)<\/article>/;

// The pages the llms.txt is made of, in its order.
const LLMS_PAGES = ['/', '/about/', '/apply/', '/projects/', '/board/', '/contact/'];

function pagesIn(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) return entry.name === 'static' ? [] : pagesIn(full);
    return entry.name === 'index.html' ? [full] : [];
  });
}

const routeOf = (file) => {
  const relative = path.relative(BUILD, path.dirname(file)).split(path.sep).join('/');
  return relative ? `/${relative}/` : '/';
};

function liftSummary(html, file) {
  const match = html.match(SUMMARY);
  if (!match) return { html, summary: null };

  return { html: html.replace(match[0], ''), summary: match[1].trim() };
}

function intoNoscript(html, content, file) {
  if (!NOSCRIPT.test(html)) {
    throw new Error(`static-html: no "enable JavaScript" <noscript> to replace in ${path.relative(BUILD, file)}`);
  }

  return html.replace(NOSCRIPT, () => `<noscript>${content}</noscript>`);
}

/* ---------- llms.txt: the summaries as Markdown ---------- */

const decode = (text) => text
  .replace(/&nbsp;/g, ' ')
  .replace(/&quot;/g, '"')
  .replace(/&#x27;|&#39;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
  .replace(/&amp;/g, '&');

const absolute = (href) => (href.startsWith('/') ? `${SITE_URL}${href}` : href);

function toMarkdown(html) {
  return decode(html
    .replace(/<nav\b[\s\S]*?<\/nav>/g, '')
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (_, href, text) => `[${text}](${absolute(href)})`)
    .replace(/<\/?(strong|b)>/g, '**')
    // One level down from the page's own: each page is a section of the file.
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/g, '\n## $1\n\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/g, '\n### $1\n\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/g, '\n#### $1\n\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/g, '- $1\n')
    .replace(/<\/(ul|ol)>/g, '\n')
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/g, '$1\n\n')
    .replace(/<[^>]+>/g, ''))
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function llmsTxt(summaries) {
  const sections = LLMS_PAGES
    .filter((route) => summaries.has(route))
    .map((route) => {
      const body = toMarkdown(summaries.get(route));
      return body.replace(/^## (.*)$/m, `## $1\n\nSource: ${SITE_URL}${route}`);
    });
  const members = [...summaries.keys()].filter((route) => /^\/board\/.+/.test(route));

  return [
    '# Open Project',
    '',
    "> UC Berkeley's largest tech club: 250+ members, a 100% acceptance rate, beginner-friendly workshops and student team projects for passion and industry clients.",
    '',
    ...sections.flatMap((section) => [section, '']),
    '## Board member pages',
    '',
    ...members.map((route) => `- ${SITE_URL}${route}`),
    '',
  ].join('\n');
}

/* ---------- The pages ---------- */

function main() {
  const summaries = new Map();
  const missing = [];

  pagesIn(BUILD).forEach((file) => {
    const route = routeOf(file);
    const original = fs.readFileSync(file, 'utf8');
    const { html, summary } = liftSummary(original, file);

    if (!summary) {
      missing.push(route);
      return;
    }

    summaries.set(route, summary);
    fs.writeFileSync(file, intoNoscript(html, summary, file));
  });

  if (missing.length) {
    throw new Error(
      `static-html: no summary from Seo.jsx for ${missing.join(', ')}. ` +
      'Add the route to Seo.jsx, or find the link that made react-snap save it.',
    );
  }

  const home = summaries.get('/');
  if (!home) throw new Error('static-html: no summary for the home page');

  // The fallback pages have no snapshot of their own route: the home summary,
  // with a line saying so on the not-found page.
  [
    ['200.html', home],
    ['404.html', `<p>This page could not be found.</p>${home}`],
  ].forEach(([name, content]) => {
    const file = path.join(BUILD, name);
    if (!fs.existsSync(file)) return;

    const { html } = liftSummary(fs.readFileSync(file, 'utf8'), file);
    fs.writeFileSync(file, intoNoscript(html, content, file));
  });

  const today = new Date().toISOString().slice(0, 10);
  const urls = [...summaries.keys()].sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));

  fs.writeFileSync(path.join(BUILD, 'sitemap.xml'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((route) => `  <url><loc>${SITE_URL}${route}</loc><lastmod>${today}</lastmod></url>`),
    '</urlset>',
    '',
  ].join('\n'));

  fs.writeFileSync(path.join(BUILD, 'llms.txt'), llmsTxt(summaries));

  fs.writeFileSync(path.join(BUILD, 'robots.txt'), [
    '# https://www.robotstxt.org/robotstxt.html',
    'User-agent: *',
    'Disallow:',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n'));

  console.log(`static-html: ${summaries.size} pages given a no-JavaScript summary; wrote sitemap.xml, llms.txt and robots.txt`);
}

main();
