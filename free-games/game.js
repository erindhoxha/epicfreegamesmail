// HTML for game/<slug>.html: one page for each game Epic gave away more than once (gamePages in
// data.js), for people searching "is <game> free on Epic". It answers that first, then lists every
// time the game was free, from data.json, and what the game is (game-info.js). build.js writes
// them on every run, so a new giveaway of the game shows up on its page the day it's added.
const { esc, dateRange, money, resized, alternates, STYLE, SITE, yearPath } = require("./page");
const i18n = require("./i18n");
const { G } = require("./game-i18n");

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

// "Alien: Isolation", without the ® and ™ some store titles carry.
const clean = (title) => title.replace(/[®™]/g, "").replace(/\s+/g, " ").trim();

const longDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

// Dates and prices in the page's language (English keeps page.js's).
const rangeIn = (g, lang) => (lang === "en" ? dateRange(g) : i18n.dateRange(lang, g));
const moneyIn = (g, lang) => (lang === "en" ? money(g) : i18n.money(lang, g));
const longIn = (iso, lang) => (lang === "en" ? longDate(iso) : i18n.longDate(lang, new Date(iso)));

function length(g, lang = "en") {
  if (!g.free_until) return "";
  return G[lang].days(Math.max(1, Math.round((new Date(g.free_until) - new Date(g.free_from)) / 864e5)));
}

// The longest wait between two giveaways, in whole months ("" if under a month).
function longestGap(giveaways, lang = "en") {
  let longest = 0;
  for (let i = 1; i < giveaways.length; i++) {
    longest = Math.max(longest, new Date(giveaways[i - 1].free_from) - new Date(giveaways[i].free_until || giveaways[i].free_from));
  }
  const months = Math.floor(longest / (30.44 * 864e5));
  if (months >= 24) return G[lang].years(Math.floor(months / 12));
  return months >= 1 ? G[lang].months(months) : "";
}

// The answer to "is it free on Epic?" now. A page only changes when the list does, so a "yes"
// also carries what to say once that giveaway is over (the script at the bottom swaps it in).
function answer(page, now, lang = "en") {
  const w = G[lang];
  const name = esc(clean(page.title));
  const [latest] = page.giveaways;
  const past = page.giveaways.filter((g) => new Date(g.free_from) <= now);
  const notNow = (list) => w.notNow(name, list.length, esc(rangeIn(list[0], lang)));
  if (new Date(latest.free_from) > now) return `<p class="answer">${w.notYet(name, esc(rangeIn(latest, lang)))}</p>`;
  if (!latest.free_until || new Date(latest.free_until) > now)
    return `<p class="answer" data-until="${latest.free_until || ""}">${w.yes(latest.free_until ? esc(longIn(latest.free_until, lang)) : "")} ${w.yesMore(page.giveaways.length)}</p>
      <p class="answer" data-after hidden>${notNow(past)}</p>`;
  return `<p class="answer">${notNow(past)}</p>`;
}

// One giveaway: its dates, how long it lasted, and a link to that month on its year's list.
function giveawayRow(g, linkYears, lang = "en") {
  const from = new Date(g.free_from);
  const y = from.getUTCFullYear();
  const when = esc(rangeIn(g, lang));
  const label = linkYears.includes(y) ? `<a href="${i18n.LANGS[lang].prefix}${yearPath(y)}#${MONTHS[from.getUTCMonth()]}-${y}">${when}</a>` : when;
  const details = [length(g, lang), moneyIn(g, lang) && G[lang].normally(moneyIn(g, lang))].filter(Boolean).join(" · ");
  return `
          <li><span class="name">${label}</span>${details ? `<span class="sub">${esc(details)}</span>` : ""}</li>`;
}

function structuredData(page, url, title, description, storeUrl, about, lang = "en") {
  const t = i18n.LANGS[lang];
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": url,
        url,
        name: title,
        description,
        inLanguage: t.hreflang,
        isPartOf: { "@id": `${SITE}/#website` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        about: {
          "@type": "VideoGame",
          name: clean(page.title),
          ...(storeUrl ? { url: storeUrl } : {}),
          ...(about?.description ? { description: about.description } : {}),
          ...(about?.developer ? { author: { "@type": "Organization", name: about.developer } } : {}),
          ...(about?.publisher ? { publisher: { "@type": "Organization", name: about.publisher } } : {}),
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t.home, item: `${SITE}${t.prefix}/` },
          { "@type": "ListItem", position: 2, name: t.freeGames, item: `${SITE}${t.prefix}/free-games` },
          { "@type": "ListItem", position: 3, name: clean(page.title), item: url },
        ],
      },
    ],
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

const GAME_STYLE = `<style>
      .signup-top { margin: 4px 0 20px; }
      .signup-top #backup { margin: 4px 0 0; }
      .answer { margin: 0 0 12px; color: var(--ink); font-size: 18px; }
      .answer strong { color: #fff; }
      .hero { display: block; width: 100%; aspect-ratio: 460 / 215; margin: 20px 0 12px; border-radius: 10px; background: var(--raised); object-fit: cover; }
      .store { display: inline-flex; gap: 8px; margin-top: 4px; font-weight: 600; }
      h2 { margin: 36px 0 12px; color: var(--ink); font-size: 20px; }
      .dates { overflow: hidden; border: 1px solid var(--line); border-radius: 12px; background: var(--raised); }
      .dates li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; padding: 12px 16px; }
      .dates li + li { border-top: 1px solid rgba(255, 255, 255, 0.06); }
      .dates a { color: var(--ink); text-decoration: none; }
      .dates a:hover { color: var(--link); text-decoration: underline; }
      .about { margin: 0 0 6px; }
      .by { margin: 0 0 16px; color: var(--muted); font-size: 14px; }
      /* Other repeat games: a card each, with the game's picture. */
      .others { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 12px; }
      .card { display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--line); border-radius: 10px; background: var(--raised);
              color: inherit; text-decoration: none; transition: border-color 0.15s, background-color 0.15s; }
      .card:hover { border-color: var(--link); background: var(--hover); }
      .card:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
      .card .pic { position: relative; display: flex; align-items: center; justify-content: center; aspect-ratio: 460 / 215; background: var(--hover); color: var(--muted); font-size: 24px; font-weight: 700; }
      .card .pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .card .body { display: flex; flex: 1; flex-direction: column; gap: 4px; padding: 12px 14px 14px; }
      .card .title { color: var(--ink); font-weight: 600; line-height: 1.3; }
      .card:hover .title { color: var(--link); }
      .card .blurb { display: -webkit-box; overflow: hidden; color: var(--text); font-size: 14px; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
      .card .when { margin-top: auto; padding-top: 6px; color: var(--muted); font-size: 13px; }
    </style>`;

// How many other repeat games each page shows: 6 fills the grid on phones (2 across) and
// wider screens (3 across).
const OTHERS = 6;

const monthYear = (iso, lang = "en") => new Date(iso).toLocaleDateString(i18n.LANGS[lang].locale, { month: "short", year: "numeric", timeZone: "UTC" });

// The game's description in the page's language, or the English one (and whether it's English).
function describe(entry, lang) {
  const local = lang !== "en" && entry?.t?.[lang];
  return { text: local || entry?.description || "", english: lang !== "en" && !local };
}

// One of the other repeat games: its picture, name, the start of its description, and when it was free.
function card(p, info, now, lang = "en") {
  const w = G[lang];
  const name = clean(p.title);
  const image = p.giveaways.find((g) => g.image)?.image;
  const letter = esc((name.match(/[A-Za-z0-9]/) || ["?"])[0].toUpperCase());
  const past = p.giveaways.filter((g) => new Date(g.free_from) <= now);
  const blurb = describe(info[p.slug], lang);
  return `
        <a class="card" href="${i18n.LANGS[lang].prefix}${p.path}">
          <span class="pic" aria-hidden="true">${letter}${image ? `<img src="${esc(resized(image, 480))}" alt="${esc(name)}" aria-hidden="true" loading="lazy" decoding="async" onerror="this.remove()">` : ""}</span>
          <span class="body">
            <span class="title">${esc(name)}</span>${blurb.text ? `
            <span class="blurb"${blurb.english ? ' lang="en"' : ""}>${esc(blurb.text)}</span>` : ""}
            <span class="when">${esc(w.freeTimes(p.giveaways.length))}${past.length ? esc(w.last(monthYear(past[0].free_from, lang))) : ""}</span>
          </span>
        </a>`;
}

// In English or another language (game-i18n.js), at /<prefix>/game/<slug>.
// form: the signup form in this language (build.js signupForm), shown right under the answer.
function render(page, pages, now, linkYears, info = {}, lang = "en", form = "") {
  const t = i18n.LANGS[lang];
  const w = G[lang];
  const name = clean(page.title);
  const n = page.giveaways.length;
  const url = `${SITE}${t.prefix}${page.path}`;
  const store = page.giveaways.find((g) => g.url && !/\/home$/.test(g.url))?.url || "";
  const image = page.giveaways.find((g) => g.image)?.image || "";
  const price = page.giveaways.find((g) => g.original_price);
  const gap = longestGap(page.giveaways, lang);
  const about = info[page.slug]?.description ? info[page.slug] : null;
  const text = describe(about, lang);
  const by = about ? w.by(about.developer, about.publisher !== about.developer && about.publisher) : "";
  const arrow = t.dir === "rtl" ? "&larr;" : "&rarr;";

  const title = w.title(name, n);
  const description = w.description(name, n, page.giveaways.slice(0, 3).map((g) => rangeIn(g, lang)).join("; "), n > 3);

  // The games after this one, newest giveaway first (wrapping round), so each page links to
  // different ones and together they link to every game page.
  const byNewest = [...pages.values()].sort((a, b) => b.giveaways[0].free_from.localeCompare(a.giveaways[0].free_from) || a.slug.localeCompare(b.slug));
  const at = byNewest.indexOf(page);
  const others = [...byNewest.slice(at + 1), ...byNewest.slice(0, at)].slice(0, OTHERS);

  return `<!DOCTYPE html>
<!-- Generated by free-games/build.js and free-games/game.js. Edit those, not this file. -->
<html lang="${t.hreflang}"${t.dir === "rtl" ? ' dir="rtl"' : ""}>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${esc(image ? resized(image, 1200) : `${SITE}/img/og-image.jpg?v=2`)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Epic Free Games Mail" />
    <meta property="og:locale" content="${t.og}" />
    <link rel="canonical" href="${url}" />
    ${alternates(page.path)}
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
    <link href="/styles/signup.css" rel="stylesheet" />
    ${STYLE}
    ${GAME_STYLE}
    ${structuredData(page, url, title, description, store, about, lang)}
  </head>
  <body>
    <nav class="site-nav" aria-label="Main">
      <div class="site-nav-inner">
        <a class="site-nav-brand" href="${t.prefix}/" aria-label="Epic Free Games Mail home"><svg viewBox="0 0 512 512" width="24" height="24" aria-hidden="true" focusable="false"><rect width="512" height="512" fill="#0E1424"/><path fill="#F1F4F8" d="M146 112h224v64H230v48h120v64H230v48h140v64H146z"/></svg><span>Epic Free Games Mail</span></a>
        <div class="site-nav-links">
          <a href="${t.prefix}/free-games">${esc(t.navAll)}</a>
          <a class="site-nav-advertise" href="${t.prefix}/advertise">${esc(t.navAdvertise)}</a>
          <a class="site-nav-cta" href="${t.prefix}/#subscribe">${esc(t.navSubscribe)}</a>
          ${i18n.switcher(page.path, lang)}
        </div>
      </div>
    </nav>
    <main>
      <h1>${esc(w.h1(name))}</h1>
      ${answer(page, now, lang)}${form ? `
      <div class="signup signup-top">
        <p><strong>${esc(w.signupTitle)}</strong></p>
        ${form}
      </div>` : ""}
      ${image ? `<img class="hero" src="${esc(resized(image, 640))}" alt="${esc(name)}" decoding="async" onerror="this.remove()">` : ""}
      ${about ? `<p class="about"${text.english ? ' lang="en"' : ""}>${esc(text.text)}</p>
      <p class="by">${by ? `${esc(by.replace(/\.$/, ""))}. ` : ""}${esc(w.from[about.source === "steam" ? "steam" : "epic"])}</p>` : ""}
      ${price ? `<p>${esc(w.normallyOn(moneyIn(price, lang)))}</p>` : ""}
      ${store ? `<a class="store" href="${esc(store)}" target="_blank" rel="noopener">${esc(w.seeOn(name))} <span aria-hidden="true">${arrow}</span></a>` : ""}

      <h2>${esc(w.everyTime(name))}</h2>
      <ul class="dates">${page.giveaways.map((g) => giveawayRow(g, linkYears, lang)).join("")}
      </ul>

      <h2>${esc(w.againTitle)}</h2>
      <p>${esc(w.again(name, n, gap))}</p>

      <div class="signup">
        <p><strong>${esc(w.signupTitle)}</strong></p>
        <p>${esc(w.signupText)}</p>
        <a href="${t.prefix}/#subscribe">${esc(t.signupLink)} ${arrow}</a>
      </div>

      <h2>${esc(w.othersTitle)}</h2>
      <div class="others">${others.map((p) => card(p, info, now, lang)).join("")}
      </div>
      <p class="also"><a href="${t.prefix}/free-games">${esc(w.seeEvery)}</a></p>

      <footer>
        ${esc(w.footer)}
        <a href="${t.prefix}/privacy-policy">${esc(t.privacy)}</a>
        <p class="sites" style="margin-top: 8px">${i18n.otherSites("https://epicfreegamesmail.com", lang)}</p>
      </footer>
    </main>
    <script>
      // The page is rebuilt when the list changes, not the moment a giveaway ends, so swap a
      // "yes" for the "not right now" answer once its end has passed.
      var yes = document.querySelector("[data-until]");
      if (yes && yes.dataset.until && new Date(yes.dataset.until) <= new Date()) {
        yes.hidden = true;
        document.querySelector("[data-after]").hidden = false;
      }
    </script>
    <script src="/signup.js" defer></script>
  </body>
</html>
`;
}

module.exports = { render, clean };
