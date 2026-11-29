// Builds the website-gist email from the shared template and the kit's fields.
// The same template is rendered by out/email/blueprint/render.mjs, so both stay identical.
import template from './gist-template.html?raw';
import { booking } from '../content/site.js';

const SITE = 'https://nottobrag.app';
const link = (id) => booking.founders.find((f) => f.id === id)?.link ?? `${SITE}/contact`;

export const DEFAULTS = {
  first_name: 'Ananya',
  brand: 'Sample Home Co.',
  subject: 'Not to brag, but we might be a good fit for {brand}',
  preheader: 'Brands, creators and practical AI under one roof. A 30-minute call to see where we fit.',
  hook: 'We’re **NOT TO BRAG**, an independent creative and technology agency in Mumbai.',
  intro:
    'We bring brand, creators and practical AI together under one roof, so your story, your audience and the systems behind them work as one.',
  close_title: 'Have something in mind?',
  close_text: 'Book 30 minutes with the founder who fits what {brand} needs. We’ll listen first, then tell you honestly where we can help.',
  signoff: 'Warmly,',
  team_name: 'The NOT TO BRAG® team',
  cards: 'both', // both | riddhi | dhruv
  show_site_link: true,
  show_write: true,
};

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// {brand} / {first_name} tokens in any text field
const fill = (s, f) => String(s ?? '').replace(/\{(brand|first_name)\}/g, (_, k) => f[k] || '');
// escaped text with **bold** support
const rich = (s, f) => esc(fill(s, f)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const plain = (s, f) => fill(s, f).replace(/\*\*(.+?)\*\*/g, '$1');

// Same mini-mustache as render.mjs: {{#x}}…{{/x}}, {{^x}}…{{/x}}, {{{x}}} raw, {{x}} escaped.
function render(tpl, data) {
  tpl = tpl.replace(/\{\{\^(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, k, inner) => (data[k] ? '' : inner));
  tpl = tpl.replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, k, inner) => (data[k] ? inner : ''));
  tpl = tpl.replace(/\{\{\{(\w+)\}\}\}/g, (_, k) => String(data[k] ?? ''));
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => esc(data[k] ?? ''));
}

export function buildEmail(f) {
  const data = {
    site: SITE,
    first_name: f.first_name.trim() || 'there',
    brand: f.brand.trim(),
    subject: plain(f.subject, f),
    preheader: plain(f.preheader, f),
    hook: rich(f.hook, f),
    intro: rich(f.intro, f),
    close_title: plain(f.close_title, f),
    close_text: plain(f.close_text, f),
    signoff: plain(f.signoff, f),
    team_name: plain(f.team_name, f),
    show_site_link: f.show_site_link,
    show_write: f.show_write,
    show_riddhi: f.cards !== 'dhruv',
    show_dhruv: f.cards !== 'riddhi',
    riddhi_booking_url: link('riddhi'),
    dhruv_booking_url: link('dhruv'),
  };
  const html = render(template, data);
  const text = [
    `Hi ${data.first_name},`,
    plain(f.hook, f),
    plain(f.intro, f),
    f.show_site_link ? `See more on nottobrag.app: ${SITE}` : '',
    data.close_title,
    data.close_text,
    data.show_riddhi ? `Book a call with Riddhi: ${data.riddhi_booking_url}` : '',
    data.show_dhruv ? `Book a call with Dhruv: ${data.dhruv_booking_url}` : '',
    f.show_write ? `Prefer to write? ${SITE}/contact` : '',
    `${data.signoff}\n${data.team_name}`,
  ]
    .filter(Boolean)
    .join('\n\n');
  // Things still to fill in before sending
  const missing = [];
  if (!f.first_name.trim()) missing.push('first name');
  if (!f.brand.trim()) missing.push('brand');
  if (/\[[^\]]+\]/.test(Object.values(f).filter((v) => typeof v === 'string').join(' '))) missing.push('[brackets]');
  return { html, subject: data.subject, text, missing };
}
