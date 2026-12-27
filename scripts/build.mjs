#!/usr/bin/env node
// Static site generator for 55devs.tech. Zero dependencies (Node 18+).
// Reads content/{pt,en,es}.json and writes one HTML page per language,
// served by GitHub Pages straight from the branch.
// Usage: npm run build

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LANGS = ["pt", "en", "es"]; // first one is served at "/"
const SITE = "https://55devs.tech";
const YEAR = new Date().getFullYear();

const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const list = (items, render) => items.map(render).join("");
const dirOf = (code) => (code === LANGS[0] ? "" : `${code}/`);
const rootOf = (code) => (code === LANGS[0] ? "./" : "../");
const urlOf = (code) => `${SITE}/${dirOf(code)}`;

/** Fail the build if languages drift apart (different number of items in any list). */
function assertInSync(content) {
  const shape = (t) =>
    JSON.stringify([t.process.steps.length, t.services.items.length, t.clients.items.length]);
  for (const code of LANGS.slice(1)) {
    if (shape(content[code]) !== shape(content[LANGS[0]])) throw new Error(`content/${code}.json is out of sync with content/${LANGS[0]}.json`);
  }
}

function structuredData(t) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: "55devs",
    url: SITE,
    email: t.email,
    description: t.meta.description,
    knowsAbout: t.services.items.map((s) => s.name),
  };
}

function page(t, cssVersion) {
  const root = rootOf(t.code);
  const n = t.nav;
  const langLinks = list(
    LANGS,
    (code) =>
      `<a class="lang__opt" href="${root}${dirOf(code)}index.html" hreflang="${code}" lang="${code}"${code === t.code ? ' aria-current="true"' : ""}>${code.toUpperCase()}</a>`
  );
  return `<!DOCTYPE html>
<html lang="${t.lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(t.meta.title)}</title>
  <meta name="description" content="${esc(t.meta.description)}">
  <link rel="canonical" href="${urlOf(t.code)}">
${LANGS.map((c) => `  <link rel="alternate" hreflang="${c}" href="${urlOf(c)}">`).join("\n")}
  <link rel="alternate" hreflang="x-default" href="${urlOf(LANGS[0])}">
  <meta name="color-scheme" content="dark">
  <meta name="theme-color" content="#0e0f10">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="55devs">
  <meta property="og:title" content="${esc(t.meta.title)}">
  <meta property="og:description" content="${esc(t.meta.description)}">
  <meta property="og:url" content="${urlOf(t.code)}">
  <meta property="og:image" content="${SITE}/assets/garden-notes.jpg">
  <meta property="og:locale" content="${t.locale}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/png" href="${root}public/media/55devs-logo.png">
  <link rel="apple-touch-icon" href="${root}public/media/55devs-logo.png">
  <link rel="preload" href="${root}assets/fonts/roboto-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${root}styles/main.css?v=${cssVersion}">
  <script type="application/ld+json">${JSON.stringify(structuredData(t))}</script>
</head>
<body>
  <div class="grid-bg" aria-hidden="true"></div>
  <a class="skip" href="#main">${esc(n.skip)}</a>
  <header class="site-header">
    <div class="shell site-header__in">
      <a class="wordmark" href="${root}${dirOf(t.code)}index.html"><img src="${root}public/media/55devs-nome-horizontal.png" alt="55devs" width="1038" height="360"></a>
      <nav class="nav" aria-label="${esc(n.main)}">
        <a class="nav__link" href="#process">${esc(n.process)}</a>
        <a class="nav__link" href="#services">${esc(n.services)}</a>
        <a class="nav__link" href="#clients">${esc(n.clients)}</a>
        <a class="nav__link" href="#contact">${esc(n.contact)}</a>
        <span class="lang" role="group" aria-label="${esc(n.language)}">${langLinks}</span>
      </nav>
    </div>
  </header>

  <main id="main">
    <section class="hero shell" aria-labelledby="hero-title">
      <h1 id="hero-title" class="hero__title">${esc(t.hero.title)}</h1>
      <p class="hero__body">${esc(t.hero.body)}</p>
      <div class="actions">
        <a class="btn" href="#contact">${esc(t.hero.cta)}</a>
        <a class="btn btn--quiet" href="#process">${esc(t.hero.cta2)}</a>
      </div>
    </section>

    <section id="process" class="block shell" aria-labelledby="process-title">
      <h2 id="process-title" class="block__title">${esc(t.process.title)}</h2>
      <ol class="steps">${list(
        t.process.steps,
        (s, i) => `
        <li class="step"><span class="step__n" aria-hidden="true">${i + 1}</span><div><h3 class="step__name">${esc(s.name)}</h3><p>${esc(s.body)}</p></div></li>`
      )}
      </ol>
    </section>

    <section id="services" class="block shell" aria-labelledby="services-title">
      <h2 id="services-title" class="block__title">${esc(t.services.title)}</h2>
      <dl class="rows">${list(t.services.items, (s) => `
        <div class="row"><dt>${esc(s.name)}</dt><dd>${esc(s.body)}</dd></div>`)}
      </dl>
    </section>


    <section id="clients" class="block shell" aria-labelledby="clients-title">
      <h2 id="clients-title" class="block__title">${esc(t.clients.title)}</h2>
      <dl class="rows">${list(t.clients.items, (c) => `
        <div class="row"><dt>${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.name)}</a>` : esc(c.name)}</dt><dd>${esc(c.body)}</dd></div>`)}
      </dl>
    </section>

    <section id="experience" class="block shell" aria-labelledby="experience-title">
      <h2 id="experience-title" class="block__title">${esc(t.experience.title)}</h2>
      <p class="lead">${esc(t.experience.body)}</p>
    </section>


    <section id="contact" class="block shell" aria-labelledby="contact-title">
      <h2 id="contact-title" class="contact__title">${esc(t.contact.title)}</h2>
      <p class="contact__body">${esc(t.contact.body)}</p>
      <a class="contact__email" href="mailto:${t.email}">${esc(t.email)}</a>
    </section>
  </main>

  <footer class="site-footer">
    <div class="shell site-footer__in">
      <p>&copy; ${YEAR} 55devs. ${esc(t.footer)}</p>
      <nav class="site-footer__links" aria-label="Footer">
        <a href="#process">${esc(n.process)}</a>
        <a href="#services">${esc(n.services)}</a>
        <a href="#clients">${esc(n.clients)}</a>
        <a href="#contact">${esc(n.contact)}</a>
      </nav>
    </div>
  </footer>
</body>
</html>
`;
}

function sitemap() {
  const alternates = LANGS.map((c) => `<xhtml:link rel="alternate" hreflang="${c}" href="${urlOf(c)}"/>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${LANGS.map((c) => `  <url><loc>${urlOf(c)}</loc>${alternates}</url>`).join("\n")}
</urlset>
`;
}

async function build() {
  const content = {};
  for (const code of LANGS) content[code] = JSON.parse(await readFile(join(ROOT, "content", `${code}.json`), "utf8"));
  assertInSync(content);
  const css = await readFile(join(ROOT, "styles", "main.css"));
  const cssVersion = createHash("sha256").update(css).digest("hex").slice(0, 8);
  for (const code of LANGS) {
    const out = join(ROOT, dirOf(code), "index.html");
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, page(content[code], cssVersion));
  }
  await writeFile(join(ROOT, "sitemap.xml"), sitemap());
  await writeFile(join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  console.log(`Built ${LANGS.length} pages, sitemap.xml and robots.txt.`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
