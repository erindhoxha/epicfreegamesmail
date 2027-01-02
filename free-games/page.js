// HTML for free-games.html: every Epic giveaway as a compact list, styled like the rest
// of the site (narrow column) on the navy of the email's dark mode. Months open and close on click, a year
// picker (all years by default) narrows it to one year, and a search box finds a game across all years.
// Everything is in the HTML, so search engines see the whole list; the controls only hide parts.
// The same code also writes one page per year (epic-free-games-2025.html and so on), for people
// searching for a year's giveaways: that year's months only, all open, with no year picker.
// Every page is also written in other languages (i18n.js), at /<prefix>/free-games and so on.
const SITE = "https://epicfreegamesmail.com";
const { gamePages, pageFor } = require("./data");
const i18n = require("./i18n");

const yearPath = (y) => `/epic-free-games-${y}`;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = MONTHS.map((m) => m.slice(0, 3));

const esc = (value = "") =>
  String(value).replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch],
  );

const shortDate = (iso) => {
  const d = new Date(iso);
  return `${SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
};

// "Dec 3 – Dec 10, 2026", or "Dec 31, 2025 – Jan 1, 2026" across a new year.
function dateRange(g) {
  const from = new Date(g.free_from);
  if (!g.free_until) return `From ${shortDate(g.free_from)}, ${from.getUTCFullYear()}`;
  const until = new Date(g.free_until);
  const sameYear = from.getUTCFullYear() === until.getUTCFullYear();
  return `${shortDate(g.free_from)}${sameYear ? "" : `, ${from.getUTCFullYear()}`} – ${shortDate(g.free_until)}, ${until.getUTCFullYear()}`;
}

const money = (g) =>
  g.original_price
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: g.currency || "USD" }).format(g.original_price)
    : "";

function status(g, now, t = i18n.LANGS.en) {
  if (new Date(g.free_from) > now) return t.nextWeek;
  if (!g.free_until || new Date(g.free_until) > now) return t.freeNow;
  return "";
}

// Groups games by the year and month their giveaway started (UTC), newest first.
function group(games) {
  const years = new Map();
  for (const g of games) {
    const d = new Date(g.free_from);
    const y = d.getUTCFullYear();
    if (!years.has(y)) years.set(y, new Map());
    const months = years.get(y);
    if (!months.has(d.getUTCMonth())) months.set(d.getUTCMonth(), []);
    months.get(d.getUTCMonth()).push(g);
  }
  return years;
}

// A past giveaway of a game with its own page (see gamePages in data.js) links there; games
// that are free now or next week link straight to Epic, so they can be claimed.
function row(g, now, pages, lang = "en") {
  const t = i18n.LANGS[lang];
  const tag = status(g, now, t);
  const when = lang === "en" ? dateRange(g) : i18n.dateRange(lang, g);
  const price = lang === "en" ? money(g) : i18n.money(lang, g);
  const page = !tag && pageFor(pages, g);
  const letter = esc((g.title.match(/[A-Za-z0-9]/) || ["?"])[0].toUpperCase());
  // The letter sits behind the picture and shows if there's no picture or it fails to load.
  // Pictures load lazily, so closed months don't download theirs.
  const img = g.image ? `<img src="${esc(resized(g.image, 240))}" alt="${esc(g.title)}" aria-hidden="true" loading="lazy" decoding="async" onerror="this.remove()">` : "";
  const inner = `
              <span class="thumb" aria-hidden="true">${letter}${img}</span>
              <span class="info">
                <span class="name">${t.dir === "rtl" ? `<bdi>${esc(g.title)}</bdi>` : esc(g.title)}${tag ? ` <span class="pill">${esc(tag)}</span>` : ""}</span>
                <span class="sub">${esc(when)}${price ? ` · ${esc(t.normally(price))}` : ""}</span>
              </span>`;
  const search = esc(g.title.toLowerCase());
  if (page)
    return `
            <li data-name="${search}"><a class="row" href="${t.prefix}${page.path}">${inner}
              <span class="go" aria-hidden="true">&rarr;</span></a></li>`;
  return g.url
    ? `
            <li data-name="${search}"><a class="row" href="${esc(g.url)}" target="_blank" rel="noopener">${inner}
              <span class="go" aria-hidden="true">&rarr;</span></a></li>`
    : `
            <li data-name="${search}"><div class="row">${inner}</div></li>`;
}

// Structured data for the list page: a collection page within the site, and a breadcrumb trail
// (Home > Free games) that Google can show in search results. "<" is escaped so a game name can't
// close the script tag.
function structuredData(url, name, description, year, lang = "en") {
  const t = i18n.LANGS[lang];
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": url,
        url,
        name,
        description,
        inLanguage: t.hreflang,
        isPartOf: { "@id": `${SITE}/#website` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t.home, item: `${SITE}/` },
          ...(year
            ? [
                { "@type": "ListItem", position: 2, name: t.freeGames, item: `${SITE}${t.prefix}/free-games` },
                { "@type": "ListItem", position: 3, name: String(year), item: url },
              ]
            : [{ "@type": "ListItem", position: 2, name: t.freeGames, item: url }]),
        ],
      },
    ],
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

// Shared with the mystery games page (mystery.js).
const STYLE = `<style>
      /* Navy, the same as the email's dark mode (email-v2/template.js). */
      :root {
        --bg: #0e1424; --raised: #111a2e; --hover: #17223a; --line: #1f2a44;
        --ink: #d5dce6; --text: #98a4b6; --muted: #8a97ad; --link: #6ea8ff;
        --font: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      }
      * { box-sizing: border-box; }
      body { margin: 0; background-color: var(--bg); color: var(--text); font-family: var(--font); line-height: 1.5; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
      main { max-width: 640px; margin: 0 auto; padding: 32px 16px 64px; }
      a { color: var(--link); }

      h1 { margin: 0 0 12px; color: var(--ink); font-size: 30px; line-height: 1.2; }
      .lead { margin: 0; }
      .updated { margin: 8px 0 0; color: var(--muted); font-size: 14px; }

      .tools { position: sticky; top: 0; z-index: 2; display: flex; gap: 8px; margin: 12px -16px 8px; padding: 12px 16px; background: var(--bg); border-bottom: 1px solid var(--line); }
      .tools input, .tools select { height: 40px; margin: 0; border: 1px solid var(--line); border-radius: 8px; background-color: var(--raised); color: var(--ink);
                                    font: inherit; font-size: 15px; outline: none; }
      .tools input { flex: 1; min-width: 0; padding: 0 12px; }
      /* Own arrow instead of the browser's, so the dropdown matches the search box. */
      .tools select { flex: none; padding: 0 36px 0 12px; cursor: pointer; -webkit-appearance: none; appearance: none;
                      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%238a97ad' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
                      background-repeat: no-repeat; background-position: right 12px center; }
      .tools select option { background: var(--raised); color: var(--ink); }
      .tools input:hover, .tools select:hover { border-color: #2c3d63; }
      .tools input:focus, .tools select:focus { border-color: var(--link); box-shadow: 0 0 0 3px rgba(110, 168, 255, .2); }
      .tools select:disabled { opacity: .5; cursor: default; }
      .tools input::placeholder { color: var(--muted); }
      .empty { color: var(--muted); }

      /* Years: one row of tabs, with the older ones in a menu. */
      .years { display: flex; margin-top: 24px; border-bottom: 1px solid var(--line); font-size: 15px; font-weight: 600; }
      .years a, .years summary { color: var(--muted); text-decoration: none; white-space: nowrap; cursor: pointer; transition: color 0.15s, background-color 0.15s; }
      .years > a, .years summary { margin-bottom: -1px; padding: 10px 14px; border-bottom: 2px solid transparent; }
      .years > a:first-child { padding-left: 2px; }
      .years a:hover, .years summary:hover, .years [open] summary { color: var(--ink); }
      .years > a[aria-current], .years summary.current { border-color: var(--link); color: var(--ink); }
      .years details { position: relative; margin-left: auto; }
      .years summary { display: flex; align-items: center; gap: 8px; padding-right: 4px; list-style: none; }
      .years summary::-webkit-details-marker { display: none; }
      .years summary::after { content: ""; width: 6px; height: 6px; border: solid currentColor; border-width: 0 2px 2px 0; transform: translateY(-2px) rotate(45deg); }
      .years details > div { position: absolute; z-index: 20; top: calc(100% + 8px); right: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; width: 232px; padding: 8px; border: 1px solid var(--line); border-radius: 10px; background: var(--raised); box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35); }
      .years details a { padding: 8px 0; border-radius: 6px; text-align: center; }
      .years details a:hover, .years details a[aria-current] { background: #1c2945; color: var(--ink); }
      .years a:focus-visible, .years summary:focus-visible { outline: 2px solid var(--link); outline-offset: -2px; border-radius: 4px; }
      @media (max-width: 480px) { .years > a, .years summary { padding-left: 9px; padding-right: 9px; } .years > a:first-child { padding-left: 2px; } .years summary { padding-right: 4px; } }
      @media (max-width: 360px) { .years { font-size: 14px; } .years > a, .years summary { padding-left: 5px; padding-right: 5px; } }
      /* How many games: a pill. */
      .count { flex: none; align-self: center; min-width: 24px; padding: 2px 9px; border-radius: 99px; background: rgba(110, 168, 255, 0.13); color: var(--ink); font-size: 12px; font-weight: 600; line-height: 18px; text-align: center; }
      .also { margin: 12px 0 0; font-size: 14px; }

      /* Each month is one panel. Its arrow turns and its games slide open (browsers without
         ::details-content just open it). */
      .month { interpolate-size: allow-keywords; }
      .month summary { list-style: none; cursor: pointer; transition: background-color 0.15s; }
      .month summary::-webkit-details-marker { display: none; }
      .month summary:hover { background: #1c2945; }
      .month summary > span:first-child { flex: 1; }
      .month summary::after { content: ""; flex: none; align-self: center; width: 8px; height: 8px; margin: 0 4px 0 6px; border: solid var(--muted); border-width: 0 2px 2px 0; transform: translateY(-2px) rotate(45deg); transition: transform 0.2s, border-color 0.15s; }
      .month[open] summary::after { transform: translateY(2px) rotate(-135deg); }
      .month summary:hover::after { border-color: var(--link); }
      .month::details-content { block-size: 0; overflow: clip; transition: block-size 0.25s ease, content-visibility 0.25s allow-discrete; }
      .month[open]::details-content { block-size: auto; }
      .month li + li { border-top: 1px solid rgba(255, 255, 255, 0.06); }
      .month summary:focus-visible, .month a:focus-visible { outline: 2px solid var(--link); outline-offset: -2px; }
      .month a, .month .name, .month .go { transition: background-color 0.15s, color 0.15s, transform 0.15s; }
      .month a:hover { background: #15203a; }
      .month a:hover .name, .month a:hover .go { color: var(--link); }
      .month a:hover .go { transform: translateX(3px); }
      @media (prefers-reduced-motion: reduce) { .month *, .month::details-content, .month summary::after { transition: none; } }
      details.month { margin-top: 16px; overflow: hidden; border: 1px solid var(--line); border-radius: 12px; background: var(--raised); }
      details.month[hidden] { display: none; }
      .month summary { display: flex; align-items: baseline; gap: 12px; padding: 12px 16px; background: color-mix(in srgb, var(--hover) 80%, var(--raised)); color: var(--ink); font-size: 15px; font-weight: 700; }

      ul { margin: 0; padding: 0; list-style: none; }
      li[hidden] { display: none; }
      .row { display: flex; align-items: center; gap: 14px; padding: 10px 16px; color: inherit; text-decoration: none; }
      .thumb { position: relative; flex: none; display: flex; align-items: center; justify-content: center; width: 96px; height: 45px; overflow: hidden;
               border-radius: 6px; background: var(--hover); color: var(--muted); font-weight: 700; }
      .thumb img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .info { display: flex; flex: 1; flex-direction: column; min-width: 0; }
      .name { color: var(--ink); font-weight: 600; }
      .sub { color: var(--muted); font-size: 14px; }
      .pill { margin-left: 4px; padding: 1px 6px; border: 1px solid var(--link); border-radius: 4px; color: var(--link); font-size: 11px; font-weight: 600; white-space: nowrap; }
      .go { color: var(--muted); }

      .signup { margin-top: 40px; padding: 20px; border: 1px solid var(--line); border-radius: 8px; }
      .signup p { margin: 0 0 8px; }
      .signup strong { color: var(--ink); }
      footer { margin-top: 32px; color: var(--muted); font-size: 13px; }
      a:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
      /* The same page in other languages. */
      .langs { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 12px; }
      .langs a[aria-current] { color: var(--ink); text-decoration: none; }
      /* Arabic is written right to left: mirror what points or sits on one side. */
      [dir="rtl"] .go { transform: scaleX(-1); }
      [dir="rtl"] .month a:hover .go { transform: scaleX(-1) translateX(3px); }
      [dir="rtl"] .years > a:first-child { padding-left: 14px; padding-right: 2px; }
      [dir="rtl"] .years details { margin-left: 0; margin-right: auto; }
      [dir="rtl"] .years summary { padding-left: 4px; padding-right: 14px; }
      [dir="rtl"] .years details > div { right: auto; left: 0; }
      [dir="rtl"] .tools select { padding: 0 12px 0 36px; background-position: left 12px center; }
      [dir="rtl"] .pill { margin-left: 0; margin-right: 4px; }
      [dir="rtl"] .month summary::after { margin: 0 6px 0 4px; }
    </style>`;

// Links to every year's page: tabs for the newest years, a menu for the older ones. The one being shown is marked.
const TAB_YEARS = 4;
function yearLinks(allYears, current, lang = "en") {
  const t = i18n.LANGS[lang];
  const link = (href, label, isCurrent) => `<a href="${t.prefix}${href}"${isCurrent ? ' aria-current="page"' : ""}>${label}</a>`;
  const older = allYears.slice(TAB_YEARS);
  const inMenu = older.includes(current);
  return `
      <nav class="years" aria-label="${esc(t.byYear)}">
        ${link("/free-games", esc(t.all), !current)}${allYears.slice(0, TAB_YEARS).map((y) => `
        ${link(yearPath(y), y, y === current)}`).join("")}${older.length ? `
        <details><summary${inMenu ? ' class="current"' : ""}>${inMenu ? current : esc(t.older)}</summary><div>${older.map((y) => link(yearPath(y), y, y === current)).join("")}</div></details>` : ""}
      </nav>
      <p class="also">${t.mystery((text) => `<a href="${t.prefix}/epic-mystery-games">${esc(text)}</a>`)}</p>`;
}

// The same page in every language: hreflang links for search engines, and links for people.
function alternates(path) {
  return [
    ...i18n.CODES.map((code) => `<link rel="alternate" hreflang="${i18n.LANGS[code].hreflang}" href="${SITE}${i18n.LANGS[code].prefix}${path}" />`),
    `<link rel="alternate" hreflang="x-default" href="${SITE}${path}" />`,
  ].join("\n    ");
}
function languageLinks(path, lang) {
  return `
        <nav class="langs" aria-label="${esc(i18n.LANGS[lang].languages)}">${i18n.CODES.map((code) => {
          const l = i18n.LANGS[code];
          return `<a href="${l.prefix}${path}" hreflang="${l.hreflang}" lang="${l.hreflang}"${code === lang ? ' aria-current="page"' : ""}>${esc(l.name)}</a>`;
        }).join("")}</nav>`;
}

// Years with a page of their own. A year with only a few games (2018 had two) would be a thin
// page, so its games are only on the full list.
const pageYears = (games) => [...group(games).entries()].filter(([, months]) => [...months.values()].flat().length >= 10).map(([y]) => y);

// The full list (no year), or one year's page, in English or another language (i18n.js).
function render(allGames, now, year, lang = "en") {
  const t = i18n.LANGS[lang];
  const allYears = [...group(allGames).keys()];
  const pages = gamePages(allGames);
  const linkYears = pageYears(allGames);
  const games = year ? allGames.filter((g) => new Date(g.free_from).getUTCFullYear() === year) : allGames;
  const years = group(games);
  const yearList = [...years.keys()];
  const newest = allYears[0];
  const first = allYears[allYears.length - 1];
  const updated = i18n.longDate(lang, now);

  const options = [
    `<option value="all" selected>${esc(t.allYears)}</option>`,
    ...yearList.map((y) => `<option value="${y}">${y}</option>`),
  ].join("");

  const sections = yearList
    .flatMap((y, yi) =>
      [...years.get(y).entries()].map(
        ([m, list], mi) => `
        <details class="month" data-year="${y}" id="${MONTHS[m].toLowerCase()}-${y}"${year || (yi === 0 && mi < 2) ? " open" : ""}>
          <summary>
            <span>${lang === "en" ? `${MONTHS[m]} ${y}` : esc(i18n.monthName(lang, y, m))}</span>
            <span class="count">${esc(t.games(list.length))}</span>
          </summary>
          <ul>${list.map((g) => row(g, now, pages, lang)).join("")}
          </ul>
        </details>`,
      ),
    )
    .join("");

  const soFar = year === newest;
  const n = games.length;
  const title = year ? t.titleYear(year, n, soFar) : t.titleAll(first, newest);
  const description = year ? t.descYear(year, n, soFar) : t.descAll(first, n);
  const path = year ? yearPath(year) : "/free-games";
  const url = `${SITE}${t.prefix}${path}`;
  const h1 = year ? t.h1Year(year) : t.h1All;
  const lead = year ? t.leadYear(year, n, soFar) : t.leadAll(first, n);
  const tools = year
    ? `
        <input type="search" id="q" placeholder="${esc(t.searchYear(n, year))}" aria-label="${esc(t.searchLabel)}" />`
    : `
        <input type="search" id="q" placeholder="${esc(t.searchAll(n))}" aria-label="${esc(t.searchLabel)}" />
        <select id="year" aria-label="${esc(t.yearLabel)}">${options}</select>`;
  const arrow = t.dir === "rtl" ? "&larr;" : "&rarr;";

  return `<!DOCTYPE html>
<!-- Generated by free-games/build.js and free-games/page.js. Edit those, not this file. -->
<html lang="${t.hreflang}"${t.dir === "rtl" ? ' dir="rtl"' : ""}>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${SITE}/img/og-image.jpg?v=2" />
    <meta property="og:url" content="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Epic Free Games Mail" />
    <meta property="og:locale" content="${t.og}" />
    <link rel="canonical" href="${url}" />
    ${alternates(path)}
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png" />
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <meta name="theme-color" content="#0E1424" />
    <meta name="robots" content="index, follow" />
    <link href="/styles/nav.css" rel="stylesheet" />
    ${STYLE}
    ${structuredData(url, title, description, year, lang)}
  </head>
  <body>
    <nav class="site-nav" aria-label="Main">
      <div class="site-nav-inner">
        <a class="site-nav-brand" href="${t.prefix}/" aria-label="Epic Free Games Mail home"><svg viewBox="0 0 512 512" width="24" height="24" aria-hidden="true" focusable="false"><rect width="512" height="512" fill="#0E1424"/><path fill="#F1F4F8" d="M146 112h224v64H230v48h120v64H230v48h140v64H146z"/></svg><span>Epic Free Games Mail</span></a>
        <div class="site-nav-links">
          <a href="${t.prefix}/free-games" aria-current="page">${esc(t.navAll)}</a>
          <a class="site-nav-advertise" href="${t.prefix}/advertise">${esc(t.navAdvertise)}</a>
          <a class="site-nav-cta" href="${t.prefix}/#subscribe">${esc(t.navSubscribe)}</a>
          ${i18n.switcher(path, lang)}
        </div>
      </div>
    </nav>
    <main>
      <h1>${esc(h1)}</h1>
      <p class="lead">${esc(lead)}</p>
      <p class="updated">${esc(t.updated(updated))}</p>${yearLinks(linkYears, year, lang)}

      <div class="tools">${tools}
      </div>
      <p class="empty" id="empty" hidden>${esc(t.empty)}</p>
${sections}

      <div class="signup">
        <p><strong>${esc(t.signupTitle)}</strong></p>
        <p>${esc(t.signupText)}</p>
        <a href="${t.prefix}/#subscribe">${esc(t.signupLink)} ${arrow}</a>
      </div>
      <footer>
        ${esc(t.footerLead)} <a href="https://freegamesmail.com${t.prefix}/free-games">${esc(t.footerLink)}</a>.
        ${esc(t.credits)}
        <a href="${t.prefix}/privacy-policy">${esc(t.privacy)}</a>${languageLinks(path, lang)}
        <p class="sites" style="margin-top: 8px">${i18n.otherSites("https://epicfreegamesmail.com", lang)}</p>
      </footer>
    </main>
    <script>
      // The menu of older years closes on a click elsewhere or Escape.
      var older = document.querySelector(".years details");
      if (older) {
        document.addEventListener("pointerdown", function (e) { if (!older.contains(e.target)) older.open = false; }); // not "click": iPhones send none for a tap on the page itself
        document.addEventListener("keydown", function (e) { if (e.key === "Escape") older.open = false; });
      }
      var months = Array.prototype.slice.call(document.querySelectorAll("details.month"));
      var q = document.getElementById("q");
      var year = document.getElementById("year");
      var empty = document.getElementById("empty");

      // Shows the chosen year's months, or with a search, matching games from every year.
      function update() {
        var term = q.value.trim().toLowerCase();
        var any = false;
        months.forEach(function (m) {
          var shown = 0;
          m.querySelectorAll("li").forEach(function (li) {
            var match = !term || li.dataset.name.indexOf(term) !== -1;
            li.hidden = !match;
            if (match) shown++;
          });
          var inYear = term || !year || year.value === "all" || m.dataset.year === year.value;
          m.hidden = !inYear || shown === 0;
          if (term && shown) m.open = true;
          if (!m.hidden) any = true;
        });
        if (year) year.disabled = !!term;
        empty.hidden = any;
      }
      q.addEventListener("input", update);
      if (year) year.addEventListener("change", update);

      // A link to #march-2024 opens that month.
      var linked = location.hash && document.getElementById(location.hash.slice(1));
      if (linked && linked.dataset.year) linked.open = true;
      update();
      if (linked) linked.scrollIntoView();
    </script>
  </body>
</html>
`;
}

// Epic's own pictures are up to 2560px wide and several MB, so ask its image server for one about
// as wide as it's shown (twice that, for sharp screens). Other pictures are left as they are.
const resized = (url, width) =>
  /^https:\/\/cdn1\.epicgames\.com\/[^?]+$/.test(url) ? `${url}?h=${Math.round((width * 215) / 460)}&w=${width}&resize=1` : url;

module.exports = { render, yearPath, row, esc, dateRange, money, structuredData, resized, alternates, languageLinks, STYLE, SITE, years: pageYears };
