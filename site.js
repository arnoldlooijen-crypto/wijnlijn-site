// De Wijnlijn: kleine extra's bovenop de statische pagina's.
// Alle teksten staan al in de HTML (gebouwd door build.mjs uit content.json).
document.addEventListener('DOMContentLoaded', () => {
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Mobiel menu
  const btn = document.querySelector('.menu-btn');
  const nav = document.querySelector('nav.links');
  if (btn && nav) {
    btn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  hideExpired();
  initReveal();
});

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
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) return;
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
