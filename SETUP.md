# De Wijnlijn — website opzetten

## Wat zit er in deze map

De teksten staan in `content.json`. Bij elke push bouwt Netlify de site met `build.mjs`: dat script zet alle teksten direct in de HTML en schrijft het resultaat naar `dist/`. Daardoor zien zoekmachines en linkvoorbeelden (WhatsApp, Instagram) de volledige inhoud, ook zonder JavaScript.

- `content.json`: alle teksten, prijzen, data en contactgegevens (`meta`: mail, telefoon, KvK, plaats)
- `src/pages/`: de zes pagina's als sjabloon (`{{naam}}` = plek waar tekst uit `content.json` komt)
- `src/partials/`: kop (`head`), menu (`header`) en footer, één keer voor alle pagina's. Menunamen staan in `build.mjs` (`NAV`), dus overal hetzelfde.
- `build.mjs`: het bouwscript (alleen Node nodig, geen extra pakketten). Lokaal testen: `node build.mjs`, daarna `dist/` openen.
- Voor zoekmachines maakt `build.mjs` ook: JSON-LD (opleidingen met data en prijzen, proeverijen met prijzen), canonical-links, `sitemap.xml` en `llms.txt`. Verlopen aanbod (`until`) valt bij elke publicatie uit de HTML.
- `styles.css`: alle opmaak
- `site.js`: mobiel menu, zachte fade-in en het automatisch verbergen van verlopen aanbod (`until` in `content.json`, bijv. de Winterbox). Daarnaast de micro-interacties: opleidingenkiezer (tabs), groepsschakelaar bij de arrangementen, kiesbare thema's met wijnglas en magnetische knoppen. Die bouwen voort op HTML die `build.mjs` al uitschrijft (soms in een `<template>`); zonder JavaScript blijft de pagina zoals hij was.
- `invulformulier.html`: los formulier om `content.json` te bewerken (werkt nog met de oude indeling, zie to-do)
- `netlify.toml`: buildcommando `node build.mjs`, publiceert `dist/`
- `fallback-content.js`: verouderd, wordt niet meer gebruikt of gepubliceerd

Knoppen als "Schrijf je in", "Boek een proeverij" en "Vraag een voorstel aan" openen een vooringevulde mail (mailto). Onderwerp en vragen staan in `content.json` (`signup`, `cta`).

## Stap 1 — GitHub

1. Maak op github.com een nieuwe (privé of publieke) repository, bijvoorbeeld `wijnlijn-site`.
2. Zet alle bestanden uit deze map in die repository en push ze naar de `main`-branch.

## Stap 2 — Netlify

1. Log in op netlify.com → **Add new site → Import an existing project**.
2. Kies GitHub, geef toegang, selecteer de `wijnlijn-site`-repository.
3. Build command en publish directory staan in `netlify.toml` (`node build.mjs`, `dist`); in de Netlify-UI hoeft niets.
4. Klik **Deploy**. Je krijgt een tijdelijke `iets.netlify.app`-link om te testen.

## Stap 3 — Domeinen koppelen

Domeinen van De Wijnlijn: **dewijnlijn.nl** (primair), **dewijnlijn.com** en **wijnlijn.com**. Alle drie geregistreerd via VDX, nameservers bij Netlify DNS (`dns1` t/m `dns4.p04.nsone.net`).

**wijnlijn.nl is NIET van De Wijnlijn.** Geregistreerd sinds 1999 bij EuroDNS door een andere partij; wijst naar een server van Team Internet AG (domeinparkeerder). Niet toevoegen in Netlify.

In Netlify, bij de site → **Domain management**:

1. **dewijnlijn.nl** is het primary domain.
2. Voeg **dewijnlijn.com** en **wijnlijn.com** toe als domain alias (knop staat onderaan; max. ±3 wijzigingen per uur).
3. Zet per alias **Netlify DNS** aan (Options → Set up Netlify DNS). Netlify toont dan nameservers: moeten `dns1` t/m `dns4.p04.nsone.net` zijn, anders via helpdesk@vdx.nl laten aanpassen.
4. Netlify stuurt aliassen automatisch door (301) naar dewijnlijn.nl en regelt het HTTPS-certificaat.

Status 16 okt 2026: dewijnlijn.nl en www.dewijnlijn.nl werken. dewijnlijn.com en wijnlijn.com geven een DNS-fout (SERVFAIL, "lame delegation"): de registry verwijst naar Netlify DNS, maar daar bestaat geen zone voor deze domeinen. Stap 2 en 3 hierboven lossen dat op.

## Stap 4 — Hoe teksten aanpassen straks werkt

1. Je zus opent `invulformulier.html` (via de live site-link, bijvoorbeeld `dewijnlijn.nl/invulformulier.html` — deze staat niet in het menu, dus alleen te vinden met de directe link).
2. Ze past aan wat ze wil en klikt op **Download content.json**.
3. Ze stuurt dat bestand naar jou (mail/WhatsApp).
4. Jij vervangt het bestand `content.json` in de GitHub-repository door de nieuwe versie en pusht.
5. Netlify bouwt de site binnen ongeveer een minuut automatisch opnieuw (`node build.mjs`) — geen verdere actie nodig. Mislukt de build (bijvoorbeeld door een typfout in `content.json`), dan blijft de vorige versie gewoon online; de foutmelding staat in Netlify onder Deploys.

Let op: het invulformulier is niet met een wachtwoord beveiligd. Iedereen met de directe link kan hem openen en een JSON-bestand downloaden — maar dat overschrijft niets automatisch op de live site, want alleen jij past via GitHub de echte `content.json` aan. Voor puur familiegebruik is dat prima; deel de link verder niet breed.

## Huisstijl (definitief, oktober 2026)

- **Kleuren:** navy `#172234`, goud `#D4B676`, crème `#F3EAD8` (tekst op navy), papier `#F8F3E9` (lichte vlakken). Goud voor tekst op licht: `#7D5F27`.
- **Lettertypes:** Poppins (koppen, menu, knoppen) en EB Garamond (lopende tekst, tagline). Staan lokaal in `/fonts`, dus geen verbinding met Google nodig.
- **Logo:** `images/logo-de-wijnlijn.svg` (embleem met naam, vector, goud #DCC690 op transparant, alleen voor donkere achtergrond). Uit het officiële logo-PDF (19 okt 2026). De dienstenregel (Proeverijen ◆ Opleidingen ◆ Zakelijk advies) staat op de homepage als echte tekst, zodat hij op mobiel leesbaar blijft; tekst in `content.json` → `home.services`.
- **Iconen en delen:** `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`; `images/og-de-wijnlijn.jpg` (volledig officieel logo, 1200×630) is het plaatje dat verschijnt als iemand een link deelt (WhatsApp, LinkedIn e.d.).

## Foto's

Staan in `/images` (pety-rood, pety-wit, druiven-1, druiven-2, wijnflessen). Nieuwe foto's daar neerzetten en in de HTML of `content.json` naar het bestand verwijzen.
