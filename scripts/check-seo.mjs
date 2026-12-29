import assert from 'node:assert/strict';
import { readFile, stat, readdir } from 'node:fs/promises';
import { legacyRedirects } from '../src/legacy-redirects.mjs';

const site = 'https://onesmiledentalcare.com';
const readPage = (path) => readFile(new URL(`../dist${path}index.html`, import.meta.url), 'utf8');
const sitemap = await readFile(new URL('../dist/sitemap-0.xml', import.meta.url), 'utf8');
const pages = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
assert.ok(pages.length > 0, 'Sitemap must contain pages');
const treatments = pages.filter(url => /^\/treatments\/[^/]+\/$/.test(new URL(url).pathname));
const treatmentTitles = new Set();
const treatmentDescriptions = new Set();

for (const [source, destination] of Object.entries(legacyRedirects)) {
  const html = await readPage(source);
  assert.ok(html.includes(`content="0;url=${destination}"`), `${source}: missing immediate redirect`);
  assert.ok(html.includes(`rel="canonical" href="${site}${destination}"`), `${source}: incorrect canonical`);
  assert.ok(!pages.includes(`${site}${source}`), `${source}: redirect leaked into sitemap`);
  assert.ok(pages.includes(`${site}${destination}`), `${source}: destination missing from sitemap`);
  assert.ok(!Object.hasOwn(legacyRedirects, destination), `${source}: redirect chain`);
}

for (const url of pages) {
  const parsed = new URL(url);
  assert.equal(parsed.origin, site, `${url}: incorrect origin`);
  assert.ok(parsed.pathname.endsWith('/'), `${url}: missing trailing slash`);
  const html = await readPage(parsed.pathname);
  const preload = html.match(/<link\b[^>]*imagesrcset="\/_astro\/banner\.[^>]+>/g) ?? [];
  assert.equal(preload.length, parsed.pathname === '/' ? 1 : 0, `${url}: unexpected banner preloads`);
  if (parsed.pathname === '/') {
    assert.match(preload[0], /rel="preload" as="image" type="image\/avif"/);
    const portraitMedia = preload[0].match(/ media="([^"]+)"/)?.[1];
    const fontPreload = html.match(/<link rel="preload" as="font"[^>]*>/)?.[0];
    assert.ok(portraitMedia && fontPreload?.includes(`media="not all and ${portraitMedia}"`),
      'The heading font and portrait hero should not be preloaded together');
    const source = html.match(/<source\b[^>]*srcset="\/_astro\/banner\.[^>]+>/)?.[0];
    assert.ok(source, 'Missing mobile hero source');
    for (const attr of ['media', 'srcset', 'sizes']) {
      const value = source.match(new RegExp(` ${attr}="([^"]+)"`))?.[1];
      const key = attr === 'media' ? attr : 'image' + attr;
      assert.ok(value && preload[0].includes(`${key}="${value}"`), `Hero preload mismatch for ${attr}`);
    }
    const variants = [...source.matchAll(/(\/_astro\/banner\.[^" ,]+\.avif) \d+w/g)];
    assert.ok(variants.length > 1, 'Missing responsive portrait variants');
    for (const [, asset] of variants) await stat(new URL(`../dist${asset}`, import.meta.url));
    assert.match(html, /<img\b[^>]*src="\/_astro\/banner\.[^"]+\.webp"[^>]*fetchpriority="high"/);
  }
  assert.ok(!/fonts\.(?:googleapis|gstatic)\.com/.test(html), `${url}: external Google Fonts dependency returned`);
  for (const [logo] of html.matchAll(/<img\b[^>]*alt="One Smile Dental Care(?: Logo)?"[^>]*>/g)) {
    assert.match(logo, /sizes="98px"/, `${url}: logo sizes must match its 48px-high display size`);
    assert.match(logo, /srcset="[^"]* 200w/, `${url}: missing appropriately sized logo candidate`);
  }
  assert.ok(html.includes(`rel="canonical" href="${url}"`), `${url}: incorrect canonical`);
  assert.ok(!/<meta[^>]+content="[^"]*noindex/i.test(html), `${url}: sitemap page is noindex`);
  assert.ok(!/http-equiv="refresh"/i.test(html), `${url}: sitemap page redirects`);
  assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1, `${url}: expected one H1`);
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
  if (parsed.pathname === '/treatments/') {
    const directory = schemas.find(schema => schema['@type'] === 'ItemList');
    assert.equal(directory?.url, url);
    const items = directory.itemListElement;
    assert.deepEqual(items.map(item => item.url).sort(), [...treatments].sort(), 'Treatment directory must match sitemap');
    for (const [index, item] of items.entries()) {
      assert.equal(item.position, index + 1);
      assert.ok(html.includes(`href="${new URL(item.url).pathname}"`), `Missing treatment link: ${item.url}`);
    }
  }
  if (treatments.includes(url)) {
    const service = schemas.find(schema => schema['@type'] === 'Service');
    assert.equal(service?.url, url, `${url}: incorrect service URL`);
    assert.equal(service.provider['@id'], site + '/#dentist');
    const title = html.match(/<title>(.*?)<\/title>/)?.[1];
    const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    assert.ok(title && !treatmentTitles.has(title), `${url}: missing or duplicate title`);
    assert.ok(description && !treatmentDescriptions.has(description), `${url}: missing or duplicate description`);
    treatmentTitles.add(title);
    treatmentDescriptions.add(description);
    assert.match(html, /href="\/contact\/#contact-form"/);
    const questions = schemas.find(schema => schema['@type'] === 'FAQPage')?.mainEntity ?? [];
    assert.equal(questions.length, (html.match(/<summary\b/g) ?? []).length, `${url}: FAQ count differs from markup`);
  }
  if (parsed.pathname !== '/') {
    const breadcrumbs = schemas.find(schema => schema['@type'] === 'BreadcrumbList');
    assert.ok(breadcrumbs, `${url}: missing breadcrumb schema`);
    assert.equal(breadcrumbs.itemListElement.at(-1).item, url, `${url}: incorrect breadcrumb destination`);
    for (const [index, item] of breadcrumbs.itemListElement.entries()) {
      assert.equal(item.position, index + 1);
      assert.ok(pages.includes(item.item), `${url}: breadcrumb destination is missing`);
    }
  }
  for (const [image] of html.matchAll(/<img\b[^>]*>/g)) {
    assert.match(image, /width="[1-9][0-9]*"/, `${url}: image missing width`);
    assert.match(image, /height="[1-9][0-9]*"/, `${url}: image missing height`);
    const source = image.match(/src="([^"]+)"/)?.[1];
    if (source?.startsWith('/')) {
      assert.ok(source.startsWith('/_astro/'), `${url}: unoptimized local image`);
      assert.match(image, /srcset="[^"]+"/, `${url}: missing responsive sources`);
      for (const asset of image.matchAll(/(\/_astro\/[^" ,]+\.webp)/g)) {
        await stat(new URL(`../dist${asset[1]}`, import.meta.url));
      }
    }
  }
  // Catch broken links and obsolete aliases in generated content, including Markdown.
  for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
    const target = new URL(href.replaceAll('&amp;', '&'), url);
    if (target.origin !== site || !target.pathname.endsWith('/')) continue;
    assert.ok(!Object.hasOwn(legacyRedirects, target.pathname), `${url}: links to old URL ${href}`);
    const destination = await readPage(target.pathname);
    if (target.hash) {
      const id = decodeURIComponent(target.hash.slice(1));
      assert.ok(destination.includes(`id="${id}"`), `${url}: missing anchor destination ${href}`);
    }
  }
}

// Public compatibility copies must remain byte-for-byte intact after migration.
for (const file of await readdir(new URL('../src/assets/', import.meta.url), { recursive: true })) {
  if (!/\.(jpg|jpeg|png|webp)$/i.test(file)) continue;
  const original = await readFile(new URL(`../src/assets/${file}`, import.meta.url));
  const publicCopy = await readFile(new URL(`../dist/${file}`, import.meta.url));
  assert.ok(original.equals(publicCopy), `${file}: legacy public image changed or disappeared`);
}

// Fonts must be emitted locally; no external stylesheet is needed at runtime.
const assetDirectory = new URL('../dist/_astro/', import.meta.url);
const assetFiles = await readdir(assetDirectory);
const styles = (await Promise.all(assetFiles.filter(file => file.endsWith('.css'))
  .map(file => readFile(new URL(file, assetDirectory), 'utf8')))).join('\n');
for (const family of ['Outfit Variable', 'Plus Jakarta Sans Variable']) {
  assert.ok(styles.includes(family), `Missing self-hosted font family: ${family}`);
}
const fonts = [...styles.matchAll(/url\(["']?(\/_astro\/[^)"']+\.woff2)["']?\)/g)];
assert.ok(fonts.length >= 2, 'Expected local WOFF2 font references');
for (const [, font] of fonts) {
  await stat(new URL(`../dist${font}`, import.meta.url));
}
const headingFont = fonts.find(([, url]) => url.includes('/outfit-latin-wght-normal.'))?.[1];
assert.ok(headingFont, 'Missing Latin heading font');
const home = await readPage('/');
assert.ok(home.includes(`href="${headingFont}" crossorigin="anonymous"`), 'Heading preload must reuse the CSS font');
const icon = home.match(/<link rel="icon" type="image\/png" href="(\/_astro\/[^"]+\.png)"/)?.[1];
assert.ok(icon, 'Expected a generated favicon instead of the full-size logo');
const fullLogo = await stat(new URL('../dist/logos/logo.png', import.meta.url));
assert.ok((await stat(new URL(`../dist${icon}`, import.meta.url))).size < fullLogo.size,
  'Favicon should be smaller than the original logo');

console.log(`SEO checks passed: ${Object.keys(legacyRedirects).length} redirects and ${pages.length} canonical pages.`);
