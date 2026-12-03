// De Wijnlijn: bouwt de site uit content.json + src/ naar dist/.
// Netlify draait dit bij elke push (zie netlify.toml). Lokaal: `node build.mjs`.
// Alle teksten staan daarna gewoon in de HTML, zodat linkvoorbeelden
// (WhatsApp, Instagram) en zoekmachines de inhoud zien zonder JavaScript.
// Geen dependencies nodig: alleen Node.

import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('.', import.meta.url).pathname;
const OUT = join(ROOT, 'dist');
const SITE_URL = 'https://dewijnlijn.nl';

const data = JSON.parse(readFileSync(join(ROOT, 'content.json'), 'utf8'));
const meta = data.meta;

// ---------- hulpjes ----------
const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Platte tekst voor attributen: haal eventuele HTML-tags weg en escape.
const attr = (s) => esc(String(s ?? '').replace(/<[^>]*>/g, ''));

const phoneOk = (p) => !!p && !/x/i.test(p) && p.replace(/\D/g, '').length >= 10;
function telHref(phone) {
  let d = phone.replace(/[^\d+]/g, '');
  if (d.startsWith('00')) d = '+' + d.slice(2);
  else if (d.startsWith('0')) d = '+31' + d.slice(1);
  return 'tel:' + d;
}
const email = (meta.email || '').trim();
const phone = (meta.phone || '').trim();
const emailLink = `<a href="mailto:${esc(email)}">${esc(email)}</a>`;
const phoneLink = phoneOk(phone) ? `<a href="${telHref(phone)}">${esc(phone)}</a>` : '';

// Tekst uit content.json mag eenvoudige HTML bevatten (zoals voorheen).
// {email} en {phone} worden klikbare links.
function rich(s) {
  return String(s ?? '')
    .replace(/\{email\}/g, emailLink)
    .replace(/\{phone\}/g, phoneLink || esc(phone));
}
const paras = (arr, cls) => (arr || []).map((p) => `<p${cls ? ` class="${cls}"` : ''}>${rich(p)}</p>`).join('\n');

function mailto(subject, bodyLines) {
  let href = 'mailto:' + email + '?subject=' + encodeURIComponent(subject);
  if (bodyLines && bodyLines.length) href += '&body=' + encodeURIComponent(bodyLines.join('\n'));
  return esc(href);
}
const fill = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

const businessLine = [meta.businessName, meta.place, meta.kvk ? 'KvK ' + meta.kvk : '']
  .filter(Boolean).map(esc).join(' <span aria-hidden="true">·</span> ');

// ---------- navigatie (één plek, dus overal dezelfde namen) ----------
const NAV = [
  { href: 'proeverijen.html', label: 'Proeverijen' },
  { href: 'training.html', label: 'Opleidingen' },
  { href: 'wijn-spijs.html', label: 'Zakelijk advies' },
  { href: 'over-mij.html', label: 'Over mij' },
  { href: 'contact.html', label: 'Contact' },
];
const navLinks = (current) => NAV.map((n) => n.href === current
  ? `      <a href="${n.href}" class="active" aria-current="page">${n.label}</a>`
  : `      <a href="${n.href}">${n.label}</a>`).join('\n');
const footLinks = NAV.map((n) => `      <a href="${n.href}">${n.label}</a>`).join('\n');

// ---------- renderers per pagina ----------
function renderHome() {
  const h = data.home;
  const services = (h.services || []).map(esc).join(' <span class="sep" aria-hidden="true">&#9670;</span> ');
  const pillars = (h.pillars || []).map((p) => `      <div class="card reveal">
        <h2 class="card-title">${esc(p.title)}</h2>
        <p>${rich(p.text)}</p>
        <a href="${esc(p.link || '#')}" class="more">Meer weten &#8594;</a>
      </div>`).join('\n');

  let actueel = '';
  const a = h.actueel;
  if (a && (a.items || []).length) {
    const items = a.items.map((it) => {
      const until = it.until ? ` data-until="${esc(it.until)}"` : '';
      const cta = it.cta && it.mailSubject ? `<a class="more" href="${mailto(it.mailSubject)}">${esc(it.cta)}</a>` : '';
      return `      <div class="actueel-item"${until}>
        <strong>${esc(it.title)}</strong>
        <span>${rich(it.text)}</span>
        ${cta}
      </div>`;
    }).join('\n');
    actueel = `<section class="actueel" aria-label="${attr(a.label)}">
  <div class="container">
    <span class="eyebrow">${esc(a.label)}</span>
    <div class="actueel-items">
${items}
    </div>
  </div>
</section>`;
  }

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: meta.businessName,
    url: SITE_URL + '/',
    image: SITE_URL + '/images/og-de-wijnlijn.jpg',
    email,
    ...(phoneOk(phone) ? { telephone: telHref(phone).slice(4) } : {}),
    address: { '@type': 'PostalAddress', addressLocality: meta.place || 'Barneveld', addressCountry: 'NL' },
    areaServed: meta.place || 'Barneveld',
    sameAs: [meta.instagram].filter(Boolean),
  };
  return {
    seo: h.seo,
    headExtra: `  <script type="application/ld+json">${JSON.stringify(ld)}</script>\n`,
    services,
    cta1: esc(h.cta1),
    cta2: esc(h.cta2),
    actueel,
    h1: esc(h.h1 || meta.businessName),
    lead: paras(h.lead, 'lead'),
    pillars,
  };
}

function cardBlock(title, inner, opts = {}) {
  const id = opts.id ? ` id="${opts.id}"` : '';
  const cls = 'card reveal' + (opts.cls ? ' ' + opts.cls : '');
  return `<div class="${cls}"${id}>
  <h2 class="card-title">${esc(title)}</h2>
${inner}
</div>`;
}

function renderProeverijen() {
  const d = data.proeverijen;
  const sectionHtml = (s) => cardBlock(s.title,
    [paras(s.text), s.fact ? `<p class="fact">${rich(s.fact)}</p>` : '', s.closing ? `<p class="closing">${rich(s.closing)}</p>` : '']
      .filter(Boolean).join('\n'));

  // Blok: thema's
  const t = d.thema;
  const themaHtml = t ? cardBlock(t.title, `${paras(t.intro)}
<ol class="theme-grid">
${t.items.map((it, i) => `  <li class="theme">
    <span class="theme-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
    <h3>${esc(it.name)}${it.badge ? ` <span class="badge">${esc(it.badge)}</span>` : ''}</h3>
    <p>${rich(it.text)}</p>
    <p class="theme-example"><span>${esc(t.exampleLabel || 'Bijvoorbeeld')}:</span> ${rich(it.example)}</p>
  </li>`).join('\n')}
</ol>`, { id: 'thema', cls: 'card-wide' }) : '';

  // Blok: arrangementen
  const ar = d.arrangement;
  const arrHtml = ar ? cardBlock(ar.title, `${paras(ar.intro)}
<div class="arr-grid">
${ar.options.map((o) => `  <div class="arr">
    <h3>${esc(o.name)}</h3>
    <p class="arr-meta">${esc(o.wines)} · ${esc(o.duration)}</p>
    <p class="arr-price">${esc(o.price)} <span>${esc(ar.priceLabel)}</span></p>
    <p class="arr-small">${esc(ar.smallGroupLabel)}: ${esc(o.priceSmallGroup)} p.p.</p>
  </div>`).join('\n')}
</div>
<p class="fact">${rich(ar.note)}</p>
<h3 class="sub">${esc(ar.includedTitle)}</h3>
<ul class="checklist">
${ar.included.map((x) => `  <li>${rich(x)}</li>`).join('\n')}
</ul>
<p>${rich(ar.includedNote)}</p>
<h3 class="sub">${esc(ar.takeHomeTitle)}</h3>
<p>${rich(ar.takeHome)}</p>`, { id: 'arrangement', cls: 'card-wide' }) : '';

  // Blok: werkwijze en voorwaarden
  const w = d.werkwijze;
  const werkHtml = w ? cardBlock(w.title, `<ol class="steps">
${w.steps.map((s) => `  <li><strong>${esc(s.title)}</strong> ${rich(s.text)}</li>`).join('\n')}
</ol>
<dl class="terms">
${w.terms.map((x) => `  <div><dt>${esc(x.label)}</dt><dd>${rich(x.text)}</dd></div>`).join('\n')}
</dl>
<p class="closing">${rich(w.closing)}</p>
${d.cta ? `<p><a class="btn btn-fill" href="${mailto(d.cta.mailSubject, d.cta.mailBody)}">${esc(d.cta.label)}</a></p>` : ''}`, { id: 'voorwaarden', cls: 'card-wide' }) : '';

  const secs = d.sections || [];
  const parts = [];
  secs.forEach((s, i) => {
    parts.push(sectionHtml(s));
    if (i === 0) parts.push(themaHtml, arrHtml, werkHtml);
  });
  return {
    seo: d.seo,
    eyebrow: esc(d.eyebrow),
    heading: esc(d.heading),
    intro: paras(d.intro),
    sections: parts.filter(Boolean).join('\n'),
    cta: d.cta ? `<a href="${mailto(d.cta.mailSubject, d.cta.mailBody)}" class="btn btn-fill">${esc(d.cta.label)}</a>` : '',
  };
}

function renderOpleidingen() {
  const d = data.opleidingen;
  const su = d.signup;
  const courses = (d.courses || []).map((c) => {
    const vars = { code: c.code, name: c.name, bookPrice: c.bookPrice || '' };
    const priceNote = c.bookPrice ? `Exclusief lesboek t.w.v. ${c.bookPrice}` : (c.priceNote || '');
    const metaItem = (label, value) => value ? `    <div><strong>${esc(label)}</strong>${rich(value)}</div>` : '';
    const btn = su ? `  <p class="course-cta"><a class="btn btn-fill" href="${mailto(fill(su.mailSubject, vars), (su.mailBody || []).map((l) => fill(l, vars)))}">${esc(su.label)}</a></p>` : '';
    return `<div class="course reveal">
  <div class="course-head">
    <h2>${esc(c.code)} - ${esc(c.name)}</h2>
    <span class="price">${esc(c.price)}</span>
  </div>
  <div class="subtitle">${rich(c.subtitle)}</div>
${paras(c.text)}
  <div class="meta">
${[metaItem('Duur', c.duration), metaItem('Proeven', c.tasting), metaItem('Data', c.dates),
   metaItem('Investering', (c.price || '') + (priceNote ? ' - ' + priceNote : '')), metaItem('Voor wie', c.audience)].filter(Boolean).join('\n')}
  </div>
${btn}
</div>`;
  }).join('\n');

  const blocks = [];
  const pr = d.praktisch;
  if (pr) blocks.push(cardBlock(pr.title, `<dl class="terms">
${pr.items.map((x) => `  <div><dt>${esc(x.label)}</dt><dd>${rich(x.text)}</dd></div>`).join('\n')}
</dl>`, { id: 'praktisch', cls: 'card-wide' }));

  const ex = d.examen;
  if (ex) blocks.push(cardBlock(ex.title, `${paras(ex.intro)}
<div class="exam-grid">
${ex.levels.map((l) => `  <div class="exam">
    <h3>${esc(l.level)} <span>${esc(l.name)}</span></h3>
    <dl>
${ex.labels.map((lab, i) => `      <div><dt>${esc(lab)}</dt><dd>${rich(l.values[i])}</dd></div>`).join('\n')}
    </dl>
  </div>`).join('\n')}
</div>
${paras(ex.text)}`, { id: 'examen', cls: 'card-wide' }));

  const ins = d.inschrijven;
  if (ins) blocks.push(cardBlock(ins.title, `<h3 class="sub">${esc(ins.signupTitle)}</h3>
${paras(ins.signup)}
<h3 class="sub">${esc(ins.cancelTitle)}</h3>
<ul class="checklist plain">
${ins.cancel.map((x) => `  <li>${rich(x)}</li>`).join('\n')}
</ul>
<p>${rich(ins.cancelNote)}</p>`, { id: 'inschrijven', cls: 'card-wide' }));

  return {
    seo: d.seo,
    eyebrow: esc(d.eyebrow),
    heading: esc(d.heading),
    intro: paras(d.intro),
    courses,
    infoBlocks: blocks.join('\n'),
    pickerHeading: esc(d.pickerHeading),
    picker: (d.picker || []).map((p) => `      <div><strong>${esc(p.level)}</strong><span>${rich(p.text)}</span></div>`).join('\n'),
    closing: paras(d.closing),
    cta: d.cta ? `<a href="${mailto(d.cta.mailSubject, d.cta.mailBody)}" class="btn btn-fill">${esc(d.cta.label)}</a>` : '',
  };
}

function renderZakelijk() {
  const d = data.zakelijk;
  return {
    seo: d.seo,
    eyebrow: esc(d.eyebrow),
    heading: esc(d.heading),
    intro: paras(d.intro),
    sections: (d.sections || []).map((s) => cardBlock(s.title, paras(s.text))).join('\n'),
    closing: rich(d.closing),
    cta: d.cta ? `<a href="${mailto(d.cta.mailSubject, d.cta.mailBody)}" class="btn btn-fill">${esc(d.cta.label)}</a>` : '',
  };
}

function renderOver() {
  const d = data.over;
  return {
    seo: d.seo,
    eyebrow: esc(d.eyebrow),
    heading: esc(d.heading),
    photo: esc(d.photo || 'images/pety-rood.jpg'),
    photo2: esc(d.photo2 || 'images/pety-wit.jpg'),
    paragraphs: paras(d.paragraphs),
    credentials: (d.credentials || []).map((c) => `          <span>${esc(c)}</span>`).join('\n'),
    instagram: esc(meta.instagram),
  };
}

function renderContact() {
  const d = data.contact;
  const phoneOption = phoneOk(phone) ? `        <a class="contact-option" href="${telHref(phone)}">
          <span class="label">Bel</span>
          <span class="value">${esc(phone)}</span>
        </a>` : '';
  return {
    seo: d.seo,
    eyebrow: esc(d.eyebrow),
    heading: esc(d.heading),
    intro: rich(d.intro),
    phoneOption,
  };
}

const PAGES = [
  { file: 'index.html', render: renderHome },
  { file: 'proeverijen.html', render: renderProeverijen },
  { file: 'training.html', render: renderOpleidingen },
  { file: 'wijn-spijs.html', render: renderZakelijk },
  { file: 'over-mij.html', render: renderOver },
  { file: 'contact.html', render: renderContact },
];

// ---------- bouwen ----------
const partial = (name) => readFileSync(join(ROOT, 'src/partials', name + '.html'), 'utf8');
const partials = { head: partial('head'), header: partial('header'), footer: partial('footer') };

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

for (const p of PAGES) {
  const vars = p.render();
  const seo = vars.seo || {};
  const common = {
    title: attr(seo.title || meta.businessName),
    description: attr(seo.description || ''),
    headExtra: vars.headExtra || '',
    navLinks: navLinks(p.file),
    footLinks,
    email: esc(email),
    phoneLink,
    instagram: esc(meta.instagram),
    businessLine,
    year: String(new Date().getFullYear()),
  };
  let html = readFileSync(join(ROOT, 'src/pages', p.file), 'utf8');
  html = html.replace(/\{\{>\s*(\w+)\s*\}\}/g, (m, k) => {
    if (!(k in partials)) throw new Error(`Onbekende partial ${k} in ${p.file}`);
    return partials[k];
  });
  const all = { ...common, ...vars };
  html = html.replace(/\{\{(\w+)\}\}/g, (m, k) => {
    if (!(k in all)) throw new Error(`Onbekende plek {{${k}}} in ${p.file}`);
    return all[k] ?? '';
  });
  writeFileSync(join(OUT, p.file), html);
}

// Statische bestanden meekopiëren
const COPY = ['styles.css', 'site.js', 'content.json', 'invulformulier.html', 'favicon.ico', 'favicon-32.png',
  'apple-touch-icon.png', 'images', 'fonts'];
for (const f of COPY) {
  const src = join(ROOT, f);
  if (existsSync(src)) cpSync(src, join(OUT, f), { recursive: true });
}

// Sitemap en robots.txt voor zoekmachines
const today = new Date().toISOString().slice(0, 10);
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map((p) => `  <url><loc>${SITE_URL}/${p.file === 'index.html' ? '' : p.file}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *
Disallow: /invulformulier.html

Sitemap: ${SITE_URL}/sitemap.xml
`);

console.log(`Klaar: ${PAGES.length} pagina's in dist/`);
