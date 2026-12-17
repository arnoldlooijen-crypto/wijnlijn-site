// De Wijnlijn: kleine extra's bovenop de statische pagina's.
// Alle teksten staan al in de HTML (gebouwd door build.mjs uit content.json).
// Zonder JavaScript werkt en leest alles gewoon; dit bestand voegt alleen gedrag toe.
document.addEventListener('DOMContentLoaded', () => {
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  initMenu();
  hideExpired();
  initReveal();
  initPicker();
  initGroupSwitch();
  initThemes();
  initMagnetic();
});

const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

// Start een CSS-animatie opnieuw door de klasse kort weg te halen.
function restartClass(el, cls) {
  el.classList.remove(cls);
  void el.getBoundingClientRect();
  el.classList.add(cls);
}

// Mobiel menu: paneel groeit uit de knop, streepjes worden een kruis (CSS),
// sluiten met Escape, bij klik op een link en bij klik ernaast.
function initMenu() {
  const btn = document.querySelector('.menu-btn');
  const nav = document.querySelector('nav.links');
  const header = btn && btn.closest('header');
  if (!btn || !nav || !header) return;
  nav.querySelectorAll('a').forEach((a, i) => a.style.setProperty('--i', i));

  // Groeipunt = midden van de knop, gemeten zonder de schaal van het paneel.
  const setOrigin = () => {
    const b = btn.getBoundingClientRect();
    const h = header.getBoundingClientRect();
    const x = b.left + b.width / 2 - h.left - nav.offsetLeft;
    const y = b.top + b.height / 2 - h.top - nav.offsetTop;
    nav.style.transformOrigin = `${Math.round(x)}px ${Math.round(y)}px`;
  };
  const isOpen = () => btn.getAttribute('aria-expanded') === 'true';
  const setOpen = (open) => {
    if (open) setOrigin();
    nav.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  btn.addEventListener('click', () => setOpen(!isOpen()));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) { setOpen(false); btn.focus(); }
  });
  document.addEventListener('click', (e) => {
    if (isOpen() && !nav.contains(e.target) && !btn.contains(e.target)) setOpen(false);
  });
  const wide = window.matchMedia('(min-width: 861px)');
  const onWide = () => { if (wide.matches && isOpen()) setOpen(false); };
  if (wide.addEventListener) wide.addEventListener('change', onWide);
}

// Aanbod met een einddatum (data-until="JJJJ-MM-DD") verdwijnt vanaf die dag vanzelf.
function hideExpired() {
  const today = new Date();
  const ymd = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  document.querySelectorAll('[data-until]').forEach((node) => {
    if (ymd >= node.getAttribute('data-until')) node.hidden = true;
  });
  document.querySelectorAll('.actueel').forEach((band) => {
    if (!band.querySelector('.actueel-item:not([hidden])')) band.hidden = true;
  });
}

// Zachte fade-in, alleen voor blokken die bij het laden nog buiten beeld staan.
// Wat direct zichtbaar is, wordt nooit verborgen (dus nooit vage tekst bovenaan),
// en zonder JavaScript of met 'minder beweging' staat alles gewoon in beeld.
function initReveal() {
  if (reducedMotion() || !('IntersectionObserver' in window)) return;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const nodes = [...document.querySelectorAll('.reveal')].filter((n) => n.getBoundingClientRect().top > vh);
  if (!nodes.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.08 });
  nodes.forEach((n) => { n.classList.add('pending'); io.observe(n); });
}

// Opleidingen: "Welke opleiding past bij jou?" wordt een pillenbalk (ARIA-tabs)
// met één detailpaneel. De gouden pil schuift met de voorrand eerst.
function initPicker() {
  const tpl = document.getElementById('picker-tpl');
  const grid = document.querySelector('.picker');
  if (!tpl || !grid || !('content' in tpl)) return;
  grid.replaceWith(tpl.content.cloneNode(true));
  const root = document.querySelector('.pk');
  if (!root) return;
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panes = [...root.querySelectorAll('[role="tabpanel"]')];
  const ind = root.querySelector('.pk-ind');
  const n = tabs.length;
  root.querySelector('.pk-bar').style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
  let cur = 0;

  const place = (i) => {
    const step = `(100% - 8px) / ${n}`;
    ind.style.left = `calc(4px + ${i} * ${step})`;
    ind.style.right = `calc(4px + ${n - 1 - i} * ${step})`;
  };
  place(0);

  const select = (i, focus) => {
    if (focus) tabs[i].focus();
    if (i === cur) return;
    const lead = '.24s cubic-bezier(.3,.7,.2,1)';
    const trail = '.46s cubic-bezier(.5,0,.2,1) .05s';
    ind.style.transition = i > cur ? `right ${lead}, left ${trail}` : `left ${lead}, right ${trail}`;
    place(i);
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', k === i ? 'true' : 'false');
      t.tabIndex = k === i ? 0 : -1;
    });
    panes[cur].classList.add('is-off');
    panes[cur].classList.remove('is-entering');
    panes[i].classList.remove('is-off');
    restartClass(panes[i], 'is-entering');
    cur = i;
  };

  tabs.forEach((t, i) => t.addEventListener('click', () => select(i, false)));
  root.querySelector('[role="tablist"]').addEventListener('keydown', (e) => {
    const keys = { ArrowRight: cur + 1, ArrowLeft: cur - 1, Home: 0, End: n - 1 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    select((keys[e.key] + n) % n, true);
  });
}

// Proeverijen: schakelaar tussen 10 of meer en 8 of 9 personen.
function initGroupSwitch() {
  const card = document.getElementById('arrangement');
  const sw = card && card.querySelector('.group-switch');
  if (!sw) return;
  const btn = sw.querySelector('[role="switch"]');
  const dot = sw.querySelector('.gs-dot');
  const swaps = [...card.querySelectorAll('.arr [data-small]')];
  swaps.forEach((el) => { el.dataset.big = el.textContent; });
  sw.hidden = false;
  card.classList.add('has-switch');

  const set = (small) => {
    if ((btn.getAttribute('aria-checked') === 'true') === small) return;
    btn.setAttribute('aria-checked', small ? 'true' : 'false');
    sw.classList.toggle('is-small', small);
    restartClass(dot, 'is-squish');
    swaps.forEach((el) => {
      el.textContent = small ? el.dataset.small : el.dataset.big;
      restartClass(el, 'is-changing');
    });
  };
  btn.addEventListener('click', () => set(btn.getAttribute('aria-checked') !== 'true'));
  sw.querySelectorAll('.gs-label').forEach((l) => l.addEventListener('click', () => set(l.dataset.set === 'true')));
}

// Proeverijen: themakaarten worden kiesbaar; het wijnglas ernaast vult in de
// kleur van het thema en de knop eronder mailt met het thema in het onderwerp.
const THEME_COLORS = ['#7A1F2E', '#5A1A2C', '#8E2C3C', '#D98A7E', '#E3CF7C', '#EAD38C'];
function initThemes() {
  const card = document.getElementById('thema');
  const layout = card && card.querySelector('.theme-layout');
  const tpl = layout && layout.querySelector('#thema-glass-tpl');
  if (!tpl || !('content' in tpl)) return;
  layout.appendChild(tpl.content.cloneNode(true));
  layout.classList.add('has-glass');
  const glass = layout.querySelector('.glass');
  const caption = layout.querySelector('.glass-caption');
  const cta = layout.querySelector('.theme-cta');
  const ctaLabel = cta.querySelector('.mag-label');
  const items = [...layout.querySelectorAll('.theme')];
  let cur = -1;

  const buttons = items.map((li, i) => {
    const h3 = li.querySelector('h3');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'theme-pick';
    b.setAttribute('aria-pressed', 'false');
    while (h3.firstChild) b.appendChild(h3.firstChild);
    h3.appendChild(b);
    li.classList.add('is-pickable');
    b.addEventListener('click', () => pick(i));
    return b;
  });

  function pick(i) {
    if (i === cur) return;
    cur = i;
    const li = items[i];
    items.forEach((x, k) => x.classList.toggle('is-picked', k === i));
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', k === i ? 'true' : 'false'));
    glass.style.setProperty('--liquid', THEME_COLORS[i % THEME_COLORS.length]);
    glass.classList.toggle('is-bubbly', /bubbel/i.test(li.dataset.name || ''));
    glass.classList.add('is-full');
    if (reducedMotion()) glass.classList.remove('is-pouring');
    else restartClass(glass, 'is-pouring');
    caption.textContent = li.dataset.name || '';
    cta.href = li.dataset.mail;
    cta.removeAttribute('aria-disabled');
    ctaLabel.textContent = cta.dataset.ready;
  }

  // Golf en belletjes pauzeren zodra het glas buiten beeld is.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((e) => glass.classList.toggle('is-idle', !e.isIntersecting));
    }).observe(glass);
  }
}

// Magnetische knop: binnen 30 px rond de knop beweegt de knop 0,28x en het label
// 0,14x mee met de cursor (max. 60 px horizontaal en 40 px verticaal gemeten).
// Alleen met muis of trackpad en niet bij 'minder beweging'.
function initMagnetic() {
  const els = [...document.querySelectorAll('[data-magnetic]')];
  if (!els.length || !window.matchMedia) return;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const active = () => fine.matches && !reducedMotion();
  const ZONE = 30;
  const clamp = (v, m) => Math.max(-m, Math.min(m, v));
  const state = els.map((el) => {
    let label = el.querySelector('.mag-label');
    if (!label) {
      label = document.createElement('span');
      label.className = 'mag-label';
      while (el.firstChild) label.appendChild(el.firstChild);
      el.appendChild(label);
    }
    el.classList.add('is-magnetic');
    return { el, label, x: 0, y: 0 };
  });
  let px = -9999, py = -9999, raf = 0;

  const move = (s, dx, dy) => {
    const bx = Math.round(dx * 0.28 * 10) / 10, by = Math.round(dy * 0.28 * 10) / 10;
    if (bx === s.x && by === s.y) return;
    s.el.classList.toggle('mag-out', bx === 0 && by === 0);
    s.el.style.translate = `${bx}px ${by}px`;
    s.label.style.translate = `${Math.round(dx * 0.14 * 10) / 10}px ${Math.round(dy * 0.14 * 10) / 10}px`;
    s.x = bx; s.y = by;
  };
  const update = () => {
    raf = 0;
    state.forEach((s) => {
      const r = s.el.getBoundingClientRect();
      const left = r.left - s.x, top = r.top - s.y; // positie zonder het meebewegen
      const inZone = active() && s.el.getAttribute('aria-disabled') !== 'true'
        && px >= left - ZONE && px <= left + r.width + ZONE && py >= top - ZONE && py <= top + r.height + ZONE;
      if (inZone) move(s, clamp(px - (left + r.width / 2), 60), clamp(py - (top + r.height / 2), 40));
      else move(s, 0, 0);
    });
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    px = e.clientX; py = e.clientY; schedule();
  }, { passive: true });
  window.addEventListener('scroll', schedule, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { px = py = -9999; schedule(); });
}
