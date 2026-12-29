import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const read = path => readFile(new URL('../dist/' + path, import.meta.url), 'utf8');
const sitemap = await read('sitemap-0.xml');
let links = 0;
for (const [, url] of sitemap.matchAll(/<loc>(.*?)<\/loc>/g)) {
  const path = new URL(url).pathname;
  const html = await read(path.slice(1) + 'index.html');
  assert.equal(html.match(/src="https:\/\/analytics\.ahrefs\.com\/analytics\.js"/g)?.length, 1, path);
  for (const [, attrs, content] of html.matchAll(/<a\s([^>]*)>([\s\S]*?)<\/a>/g)) {
    const href = attrs.match(/href="([^"]+)"/)?.[1] ?? '';
    let event;
    if (href.startsWith('tel:')) event = 'phone_click';
    if (href.startsWith('https://wa.me/')) {
      event = /Book/i.test(content) ? 'book_appointment'
        : /Inquire via WhatsApp/.test(content) ? 'treatment_enquiry' : 'whatsapp_click';
    }
    if (/Get Directions|View on Google Maps/i.test(content)) event = 'get_directions';
    const tags = attrs.match(/AhrefsAnalytics-event-[\w-]+/g) ?? [];
    assert.deepEqual(tags, event ? ['AhrefsAnalytics-event-' + event] : [], path + ' ' + href);
    // Ahrefs only detects a custom event at the start of the class attribute.
    if (event) {
      assert.ok(attrs.includes('class="' + tags[0]), path + ' ' + href);
      links++;
    }
  }
}
assert.ok(links > 0);

// Exercise the original form without sending email or opening WhatsApp.
const contact = await read('contact/index.html');
const handler = [...contact.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)]
  .find(([, source]) => source.includes('contact-form'))?.[1];
assert.ok(handler, 'Missing appointment form script');
const document = new EventTarget();
const form = new EventTarget();
form.dataset = {};
let resets = 0;
form.reset = () => resets++;
const feedback = { classList: { remove() {} }, scrollIntoView() {} };
document.getElementById = id => id === 'contact-form' ? form
  : id === 'form-success' ? feedback : { value: 'private test input' };
const opened = [];
const requests = [];
const window = { open: url => opened.push(url) };
runInNewContext(handler, { document, window, fetch: async url => requests.push(url) });
for (const type of ['DOMContentLoaded', 'astro:page-load', 'astro:page-load']) {
  document.dispatchEvent(new Event(type));
}
assert.equal(form.dispatchEvent(new Event('submit', { cancelable: true })), false);
assert.deepEqual(requests.map(url => new URL(url).hostname), ['formsubmit.co']);
assert.deepEqual(opened.map(url => new URL(url).hostname), ['wa.me']);
assert.equal(resets, 1);
console.log('Checked ' + links + ' enquiry links and the appointment form.');
