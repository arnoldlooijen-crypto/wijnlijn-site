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

// ---------- gegevens voor zoekmachines (JSON-LD) ----------
// Alles komt uit content.json; alleen het adres van de leslocatie staat hier.
const LESLOCATIE = {
  '@type': 'Place',
  name: meta.businessName,
  address: { '@type': 'PostalAddress', streetAddress: 'Nederwoudseweg 31', addressLocality: 'Barneveld', addressCountry: 'NL' },
};
const plain = (s) => String(s ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim();
const ldScript = (obj) => `  <script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>\n`;
const provider = { '@type': 'Organization', name: meta.businessName, url: SITE_URL + '/' };

// "€32,50" of "€115 per persoon" -> "32.50" / "115"
function priceOf(s) {
  const m = String(s ?? '').match(/€\s*(\d+)(?:,(\d{2}))?/);
  return m ? m[1] + (m[2] ? '.' + m[2] : '') : null;
}
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
// "2 & 16 februari, 2, 16 & 30 maart 2027" -> ['2027-02-02', ...]. Bij een onbekende vorm: [].
function datesOf(s) {
  const year = (String(s ?? '').match(/\b20\d{2}\b/g) || []);
  if (year.length !== 1) return [];
  const out = [];
  let days = [];
  for (const t of String(s).replace(year[0], '').toLowerCase().match(/\d+|[a-z]+/g) || []) {
    if (/^\d+$/.test(t)) { days.push(t); continue; }
    const mi = MAANDEN.indexOf(t);
    if (mi < 0 || !days.length) return [];
    days.forEach((d) => out.push(`${year[0]}-${String(mi + 1).padStart(2, '0')}-${d.padStart(2, '0')}`));
    days = [];
  }
  return days.length ? [] : out;
}
// Vandaag in Nederland; aanbod met `until` op of voor vandaag is verlopen (zelfde regel als site.js).
const vandaag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(new Date());
const nietVerlopen = (it) => !it.until || vandaag < it.until;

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
  const actueelItems = ((a && a.items) || []).filter(nietVerlopen);
  if (actueelItems.length) {
    const items = actueelItems.map((it) => {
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
    headExtra: ldScript(ld),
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

  // Blok: thema's. Zonder JavaScript blijft dit een gewoon raster. site.js maakt
  // de kaarten kiesbaar en zet het wijnglas uit het sjabloon ernaast.
  const t = d.thema;
  const themeMail = (name) => d.cta ? mailto(`${d.cta.mailSubject}: thema ${name}`, d.cta.mailBody) : '';
  const glassTpl = `<template id="thema-glass-tpl">
  <div class="glass-col">
    <svg class="glass" viewBox="0 0 200 300" width="200" height="300" aria-hidden="true" focusable="false">
      <defs><clipPath id="glass-bowl"><path d="M44 24 L156 24 C156 112 138 168 100 168 C62 168 44 112 44 24 Z"/></clipPath></defs>
      <g clip-path="url(#glass-bowl)">
        <g class="glass-fill"><g class="glass-slosh"><g class="glass-wave"><path class="glass-liquid" d="M-100 82 Q-75 75 -50 82 T0 82 T50 82 T100 82 T150 82 T200 82 T250 82 T300 82 V200 H-100 Z"/></g></g></g>
        <g class="glass-bubbles">
          <circle cx="86" cy="160" r="2.6"/><circle cx="104" cy="164" r="2"/><circle cx="116" cy="158" r="2.4"/><circle cx="96" cy="150" r="1.8"/>
        </g>
      </g>
      <path class="glass-line" d="M44 24 L156 24 C156 112 138 168 100 168 C62 168 44 112 44 24 Z"/>
      <path class="glass-line" d="M100 168 L100 262"/>
      <path class="glass-line" d="M58 266 Q100 254 142 266"/>
      <path class="glass-shine" d="M60 40 C60 90 66 120 78 140"/>
    </svg>
    <p class="glass-caption" id="glass-caption"></p>
    <a class="btn btn-fill theme-cta" aria-disabled="true" aria-describedby="glass-caption" data-magnetic data-ready="Boek dit thema"><span class="mag-label">Kies eerst een thema</span></a>
  </div>
</template>`;
  const themaHtml = t ? cardBlock(t.title, `${paras(t.intro)}
<div class="theme-layout">
<ol class="theme-grid">
${t.items.map((it, i) => `  <li class="theme" data-name="${attr(it.name)}" data-mail="${themeMail(it.name)}">
    <span class="theme-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
    <h3>${esc(it.name)}${it.badge ? ` <span class="badge">${esc(it.badge)}</span>` : ''}</h3>
    <p>${rich(it.text)}</p>
    <p class="theme-example"><span>${esc(t.exampleLabel || 'Bijvoorbeeld')}:</span> ${rich(it.example)}</p>
  </li>`).join('\n')}
</ol>
${glassTpl}
</div>`, { id: 'thema', cls: 'card-wide' }) : '';

  // Blok: arrangementen
  const ar = d.arrangement;
  // De schakelaar staat verborgen in de HTML; site.js zet hem aan en verbergt
  // dan de losse regels voor kleine groepen (zonder JavaScript blijven die staan).
  const smallUnit = `p.p. bij ${ar ? ar.smallGroupLabel : ''}`;
  const arrHtml = ar ? cardBlock(ar.title, `${paras(ar.intro)}
<div class="group-switch" hidden>
  <span class="gs-label" data-set="false">10 of meer personen</span>
  <button type="button" class="gs-btn" role="switch" aria-checked="false" aria-labelledby="gs-small">
    <span class="gs-track" aria-hidden="true"></span>
    <span class="gs-knob" aria-hidden="true"><span class="gs-dot"></span></span>
  </button>
  <span class="gs-label" id="gs-small" data-set="true">${esc(ar.smallGroupLabel)}</span>
</div>
<div class="arr-grid">
${ar.options.map((o) => `  <div class="arr">
    <h3>${esc(o.name)}</h3>
    <p class="arr-meta">${esc(o.wines)} · ${esc(o.duration)}</p>
    <p class="arr-price"><span class="arr-amount" data-small="${attr(o.priceSmallGroup)}">${esc(o.price)}</span> <span class="arr-unit" data-small="${attr(smallUnit)}">${esc(ar.priceLabel)}</span></p>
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
  const ld = ar ? {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: 'Wijnproeverij bij jou thuis of op locatie',
    serviceType: 'Wijnproeverij',
    description: plain(d.seo && d.seo.description),
    url: SITE_URL + '/proeverijen.html',
    provider,
    areaServed: 'Barneveld en omgeving',
    offers: ar.options.flatMap((o) => [[o.price, ar.priceLabel], [o.priceSmallGroup, `p.p. bij ${ar.smallGroupLabel}`]]
      .filter(([pr]) => priceOf(pr))
      .map(([pr, label]) => ({
        '@type': 'Offer',
        name: `${o.name}: ${o.wines}, ${o.duration}`,
        description: `${pr} ${label}, inclusief btw`,
        price: priceOf(pr),
        priceCurrency: 'EUR',
      }))),
  } : null;
  return {
    seo: d.seo,
    headExtra: ld ? ldScript(ld) : '',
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
  const signupHref = (c) => {
    const vars = { code: c.code, name: c.name, bookPrice: c.bookPrice || '' };
    return mailto(fill(su.mailSubject, vars), (su.mailBody || []).map((l) => fill(l, vars)));
  };
  const courses = (d.courses || []).map((c) => {
    const priceNote = c.bookPrice ? `Exclusief lesboek t.w.v. ${c.bookPrice}` : (c.priceNote || '');
    const metaItem = (label, value) => value ? `    <div><strong>${esc(label)}</strong>${rich(value)}</div>` : '';
    const btn = su ? `  <p class="course-cta"><a class="btn btn-fill" href="${signupHref(c)}">${esc(su.label)}</a></p>` : '';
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

  // Kiezer: zonder JavaScript blijft het raster (.picker) staan. site.js zet dit
  // sjabloon ervoor in de plaats: pillenbalk met één detailpaneel (ARIA-tabs).
  // Gegevens per niveau komen uit picker en courses, gekoppeld op code.
  const byCode = Object.fromEntries((d.courses || []).map((c) => [c.code, c]));
  const pk = (d.picker || []).filter((p) => byCode[p.level]);
  const pkMeta = (label, value, cls) => value ? `        <div${cls ? ` class="${cls}"` : ''}><dt>${esc(label)}</dt><dd>${rich(value)}</dd></div>` : '';
  const pickerTabs = pk.length ? `<template id="picker-tpl">
  <div class="pk">
    <div class="pk-bar" role="tablist" aria-labelledby="picker-heading">
      <span class="pk-ind" aria-hidden="true"></span>
${pk.map((p, i) => `      <button type="button" class="pk-tab" role="tab" id="pk-tab-${i}" aria-controls="pk-pane-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(p.level)}</button>`).join('\n')}
    </div>
    <div class="pk-panel">
${pk.map((p, i) => {
    const c = byCode[p.level];
    return `      <div class="pk-pane${i ? ' is-off' : ''}" role="tabpanel" id="pk-pane-${i}" aria-labelledby="pk-tab-${i}" tabindex="0">
        <p class="pk-quote">“${rich(p.text)}”</p>
        <p class="pk-title"><strong>${esc(c.code)} · ${esc(c.name)}</strong> <span>${rich(c.subtitle)}</span></p>
        <dl class="pk-meta">
${[pkMeta('Duur', c.duration), pkMeta('Data', c.dates, 'pk-dates'), pkMeta('Prijs', c.price)].filter(Boolean).join('\n')}
        </dl>
${su ? `        <a class="btn btn-fill" href="${signupHref(c)}">Schrijf je in voor ${esc(c.code)}</a>` : ''}
      </div>`;
  }).join('\n')}
    </div>
  </div>
</template>` : '';

  const ld = {
    '@context': 'https://schema.org',
    '@graph': (d.courses || []).map((c) => {
      const days = datesOf(c.dates);
      return {
        '@type': 'Course',
        name: `${c.code} ${c.name}`,
        description: plain(`${c.subtitle}${/[.!?]$/.test(c.subtitle) ? '' : '.'} ${c.audience || ''}`),
        url: SITE_URL + '/training.html',
        inLanguage: 'nl',
        provider,
        ...(priceOf(c.price) ? { offers: {
          '@type': 'Offer', category: 'Paid', price: priceOf(c.price), priceCurrency: 'EUR',
          description: plain(c.price) + (c.bookPrice ? `, exclusief lesboek van ${c.bookPrice}` : ''),
        } } : {}),
        ...(days.length ? { hasCourseInstance: {
          '@type': 'CourseInstance', courseMode: 'Onsite',
          startDate: days[0], endDate: days[days.length - 1],
          description: `${c.duration}: ${c.dates}`,
          location: LESLOCATIE,
        } } : {}),
      };
    }),
  };
  return {
    seo: d.seo,
    headExtra: ldScript(ld),
    eyebrow: esc(d.eyebrow),
    heading: esc(d.heading),
    intro: paras(d.intro),
    courses,
    infoBlocks: blocks.join('\n'),
    pickerHeading: esc(d.pickerHeading),
    picker: (d.picker || []).map((p) => `      <div><strong>${esc(p.level)}</strong><span>${rich(p.text)}</span></div>`).join('\n'),
    pickerTabs,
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

const urlOf = (file) => `${SITE_URL}/${file === 'index.html' ? '' : file}`;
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
    canonical: urlOf(p.file),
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
${PAGES.map((p) => `  <url><loc>${urlOf(p.file)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *
Disallow: /invulformulier.html

Sitemap: ${SITE_URL}/sitemap.xml
`);

// llms.txt: korte samenvatting voor AI-assistenten, automatisch uit content.json
const ar = data.proeverijen.arrangement;
writeFileSync(join(OUT, 'llms.txt'), `# ${meta.businessName}

> ${plain(data.home.seo.description)}

## Proeverijen

${ar.options.map((o) => `- ${o.name}: ${o.wines}, ${o.duration}. ${o.price} ${ar.priceLabel}, ${o.priceSmallGroup} p.p. bij ${ar.smallGroupLabel}.`).join('\n')}
- ${plain(ar.note)}

## Opleidingen

${data.opleidingen.courses.map((c) => `- ${c.code} ${c.name}: ${c.duration}, ${c.dates}. ${plain(c.price)}${c.bookPrice ? `, exclusief lesboek van ${c.bookPrice}` : ''}.`).join('\n')}
- Leslocatie: ${LESLOCATIE.address.streetAddress}, ${LESLOCATIE.address.addressLocality}

## Pagina's

${PAGES.map((p) => { const seo = p.render().seo || {}; return `- [${plain(seo.title)}](${urlOf(p.file)}): ${plain(seo.description)}`; }).join('\n')}

## Contact

- ${email}${phoneOk(phone) ? `\n- ${phone}` : ''}
- ${meta.instagram}
`);

console.log(`Klaar: ${PAGES.length} pagina's in dist/`);
