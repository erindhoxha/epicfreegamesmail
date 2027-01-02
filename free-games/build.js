// Adds this week's and next week's free games from Epic's own feed to free-games/data.json,
// then writes free-games.html and one page per year (page.js), epic-mystery-games.html (mystery.js),
// a page for each game given away more than once (game/*.html, game.js) and the
// "Epic free games this week" part of index.html (home.js).
// Runs daily from .github/workflows/free-games-list.yml, and after each Mailjet draft. Sends nothing.
// Usage (from the repo root): node free-games/build.js [--no-fetch]
const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { steamPrice } = require("./steam-price");
const { fetchExtras, EXTRAS_FILE } = require("./extras");
const { DATA_FILE, normalise, merge, isPlaceholder, gamePages } = require("./data");

const OUT = path.join(__dirname, "..", "free-games.html");

// ---- Epic's feed -> entries -------------------------------------------------------------

const storeUrl = (game) => {
  const slug = game.pageSlug || game.catalogNs?.mappings?.[0]?.pageSlug || game.productSlug;
  if (!slug || slug === "[]") return "";
  return `https://store.epicgames.com/en-US/${game.offerType === "BUNDLE" ? "bundles" : "p"}/${slug}`;
};

// Free (100% off) offers that are live now or announced for next week.
function freeOffers(game) {
  const groups = [
    ...(game.promotions?.promotionalOffers || []),
    ...(game.promotions?.upcomingPromotionalOffers || []),
  ];
  return groups
    .flatMap((g) => g.promotionalOffers || [])
    .filter((o) => o.discountSetting?.discountPercentage === 0);
}

// Epic's wide store image (the same one the email uses).
const pickImage = (game) => {
  const byType = (type) => game.keyImages?.find((img) => img.type === type)?.url;
  return byType("DieselStoreFrontWide") || byType("OfferImageWide") || byType("DieselGameBoxWide") || "";
};

async function fetchFromEpic() {
  const res = await axios.get("https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions", {
    params: { locale: "en-US", country: "US", allowCountries: "US" },
    timeout: 30000,
  });
  const entries = [];
  const elements = res.data.data.Catalog.searchStore.elements;
  for (const game of elements) {
    const price = game.price?.totalPrice;
    for (const offer of freeOffers(game)) {
      const entry = normalise({
        title: game.title,
        url: storeUrl(game),
        image: pickImage(game),
        original_price: price?.originalPrice ? price.originalPrice / 100 : null,
        currency: price?.currencyCode,
        free_from: offer.startDate,
        free_until: offer.endDate,
        source: "epic",
      });
      if (entry) entries.push(entry);
    }
  }
  // A giveaway with no price in Epic's feed (the holiday Mystery Games): use Steam's normal price.
  for (const entry of entries) {
    if (entry.original_price) continue;
    const steam = await steamPrice(entry.title);
    if (steam) Object.assign(entry, { original_price: steam.cents / 100, currency: "USD" });
  }
  // For the home page's timer. Counts Mystery Games, which aren't saved until they're revealed.
  const starts = elements
    .flatMap((game) => freeOffers(game).map((o) => ({ at: new Date(o.startDate).toISOString(), title: game.title, image: pickImage(game) })))
    .filter((s) => new Date(s.at) > new Date())
    .sort((a, b) => a.at.localeCompare(b.at));
  const mystery = starts.find((s) => s.at === starts[0].at && isPlaceholder(s.title));
  const upcoming = starts.length ? { at: starts[0].at, mystery: Boolean(mystery), image: mystery?.image || "" } : null;
  return { entries, upcoming };
}

const { render, yearPath, years } = require("./page");
const i18n = require("./i18n");
const mystery = require("./mystery");
const game = require("./game");
const gameInfo = require("./game-info");
const ROOT = path.join(__dirname, "..");
const { renderHome, homeHead } = require("./home");
const { H, phrase, missingPhrases } = require("./home-i18n");
const pageI18n = require("./page-i18n");

// The other pages, hand-written in English (advertise.html...) and translated with
// pages-i18n.json into <prefix>/advertise.html and so on (page-i18n.js). The example emails stay
// in English, like the emails themselves. /confirm and /welcome are opened after signing up on a
// page in that language (signup.js), so they aren't in the sitemap; the welcome page's free games
// section is the language's own.
const OTHER_PAGES = [
  { path: "/advertise" }, { path: "/privacy-policy", legal: true }, { path: "/terms-and-conditions", legal: true },
  { path: "/confirm", hidden: true, menu: false }, { path: "/welcome", hidden: true },
];
const PAGE_NAMES = [["Epic Free Games Mail", "{site}"], ["EpicFreeGamesMail", "{siteId}"], ["epicfreegamesmail.com", "{domain}"]];
const inEnglishOnly = (p) => /^\/(example-email|admin)/.test(p) || /\.\w+$/.test(p);
function writeOtherPages(live) {
  const opts = {
    SITE, LANGS: i18n.LANGS, CODES: i18n.CODES, switcher: i18n.switcher, names: PAGE_NAMES,
    dict: pageI18n.readDict(path.join(__dirname, "pages-i18n.json")), missing: new Set(),
    translated: (p) => !inEnglishOnly(p), navEnd: /<\/div>(?=\s*<\/div>\s*<\/nav>)/, legalClass: "mt-2 text-sm text-muted",
  };
  for (const { path: p, legal, menu } of OTHER_PAGES) {
    const file = path.join(ROOT, `${p.slice(1)}.html`);
    const english = pageI18n.localize(fs.readFileSync(file, "utf8"), p, "en", { ...opts, menu });
    fs.writeFileSync(file, english);
    for (const code of i18n.CODES.filter((c) => c !== "en")) {
      fs.writeFileSync(path.join(ROOT, i18n.LANGS[code].prefix.slice(1), `${p.slice(1)}.html`), pageI18n.page(english, p, code, { ...opts, legal, menu, live }));
    }
  }
  return opts.missing;
}

const INDEX = path.join(__dirname, "..", "index.html");

// Replaces the "Free on Epic right now" section of the home page, its description and structured
// data, the language menu and the links to the home page in other languages, then writes those
// (/<prefix>/index.html) from it (translatedHome).
function updateHome(games, now, upcoming, extras, allYears) {
  const html = fs.readFileSync(INDEX, "utf8");
  if (!html.includes("free-now:start")) throw new Error("free-now markers missing from index.html");
  const updated = localHome(html, games, now, upcoming, extras, allYears, "en");
  fs.writeFileSync(INDEX, updated);
  for (const code of i18n.CODES.filter((c) => c !== "en")) {
    const dir = path.join(ROOT, i18n.LANGS[code].prefix.slice(1));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), translatedHome(updated, games, now, upcoming, extras, allYears, code));
  }

  // The welcome page (shown after signing up) has the same section.
  const WELCOME = path.join(__dirname, "..", "welcome.html");
  if (fs.existsSync(WELCOME)) {
    const welcome = fs.readFileSync(WELCOME, "utf8");
    fs.writeFileSync(WELCOME, welcome.replace(/<!-- free-now:start[\s\S]*?<!-- free-now:end -->/, renderHome(games, now, upcoming, extras)));
  }
}

// The parts of the home page that depend on the language: the free games section, the
// description (and its copies for sharing), the structured data for this week's games, the
// language menu and the hreflang links.
function localHome(html, games, now, upcoming, extras, allYears, lang) {
  const head = homeHead(games, now, lang);
  const quoted = head.description.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const alternates = [
    ...i18n.CODES.map((c) => `<link rel="alternate" hreflang="${i18n.LANGS[c].hreflang}" href="${SITE}${i18n.LANGS[c].prefix}/" />`),
    `<link rel="alternate" hreflang="x-default" href="${SITE}/" />`,
  ].join("\n    ");
  return html
    .replace(/<!-- free-now:start[\s\S]*?<!-- free-now:end -->/, renderHome(games, now, upcoming, extras, allYears, lang))
    .replace(/<!-- lang-menu:start -->[\s\S]*?<!-- lang-menu:end -->/, `<!-- lang-menu:start -->${i18n.switcher("/", lang)}<!-- lang-menu:end -->`)
    .replace(/(name="description"\s+content=")[^"]*"/, `$1${quoted}"`)
    .replace(/(property="og:description"\s+content=")[^"]*"/, `$1${quoted}"`)
    .replace(/(name="twitter:description"\s+content=")[^"]*"/, `$1${quoted}"`)
    .replace(/\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*" \/>/g, "")
    .replace(/(<link rel="canonical" href="[^"]*" \/>)/, `$1\n    ${alternates}`)
    .replace(/\s*<script type="application\/ld\+json" id="free-now-data">[\s\S]*?<\/script>/, "")
    .replace("</head>", `    <script type="application/ld+json" id="free-now-data">${head.structuredData}</script>\n  </head>`);
}


// The home page in another language: each English text of index.html swapped for the language's
// (home-i18n.js), its language, address and links set, and the free games section in that
// language. A text that's missing is left in English and reported, so the build still works.
function translatedHome(english, games, now, upcoming, extras, allYears, lang) {
  const t = i18n.LANGS[lang];
  const words = H[lang].page;
  const url = `${SITE}${t.prefix}/`;
  let html = english;
  for (const [key, text] of Object.entries(H.en.page)) html = html.replace(phrase(text), () => words[key]);
  // Mailjet's signup form is in English: use our own (signup.js), already translated, instead.
  html = html
    .replace(/\s*<iframe\s+data-w-type="embedded"[\s\S]*?<\/iframe>/, "")
    .replace(/\s*<script type="text\/javascript" src="https:\/\/app\.mailjet\.com\/[^"]*"[^>]*><\/script>/, "")
    .replace('<div id="backup" hidden>', '<div id="backup">')
;
  html = html
    .replace('<html lang="en">', `<html lang="${t.hreflang}"${t.dir === "rtl" ? ' dir="rtl"' : ""}>`)
    .replace('content="en_US"', `content="${t.og}"`)
    .replace(/(<link rel="canonical" href=")[^"]*"/, `$1${url}"`)
    .replace(/(property="og:url" content=")[^"]*"/, `$1${url}"`)
    .replace(/(property="twitter:url" content=")[^"]*"/, `$1${url}"`)
    .replace(/href="\/(free-games|epic-mystery-games|advertise|privacy-policy|terms-and-conditions)"/g, `href="${t.prefix}/$1"`)
    .replace(/href="\/#subscribe"/g, `href="${t.prefix}/#subscribe"`)
    .replace(/(<a href="https:\/\/(?:(?:epic|steam|gog)free|free)gamesmail\.com)\/(?=["?])/g, `$1${t.prefix}/`) // the other sites, in this language
    .replace('class="site-nav-brand" href="/"', `class="site-nav-brand" href="${t.prefix}/"`)
    .replace('"@id": "https://epicfreegamesmail.com/#faq",\n            "url": "https://epicfreegamesmail.com/"', `"@id": "${url}#faq",\n            "url": "${url}",\n            "inLanguage": "${t.hreflang}"`);
  return localHome(html, games, now, upcoming, extras, allYears, lang);
}

// Shortens the titles that are too long for search results (page-i18n.js fitTitle), on every
// page the site serves: the pages in the root and game/, in English and in each language.
function fitTitles() {
  const dirs = i18n.CODES.flatMap((c) => [i18n.LANGS[c].prefix.slice(1), path.join(i18n.LANGS[c].prefix.slice(1), "game")]);
  for (const dir of dirs) {
    const full = path.join(ROOT, dir);
    if (!fs.existsSync(full)) continue;
    for (const file of fs.readdirSync(full).filter((f) => f.endsWith(".html"))) {
      const html = fs.readFileSync(path.join(full, file), "utf8");
      const fitted = pageI18n.fitTitle(html);
      if (fitted !== html) fs.writeFileSync(path.join(full, file), fitted);
    }
  }
}

// Tells search engines when the pages that change were last updated, and adds pages that
// aren't listed yet (a new year's page). Past years' pages keep the date they were added.
const SITE = "https://epicfreegamesmail.com";
const SITEMAP = path.join(ROOT, "sitemap.xml");
function updateSitemap(now, newestYear, allYears) {
  const day = now.toISOString().slice(0, 10);
  let xml = fs.readFileSync(SITEMAP, "utf8");
  // The list and year pages in other languages too (i18n.js), under their prefix.
  const inEvery = (pages) => i18n.CODES.flatMap((code) => pages.map((p) => `${i18n.LANGS[code].prefix}${p}`));
  const changing = inEvery(["/", "/free-games", yearPath(newestYear), "/epic-mystery-games"]);
  const listed = [...changing, ...inEvery(allYears.map(yearPath)), ...inEvery(OTHER_PAGES.filter((p) => !p.hidden).map((p) => p.path))];
  for (const page of new Set(listed)) {
    const loc = `${SITE}${page}`;
    const entry = new RegExp(`(<loc>${loc.replace(/[.]/g, "\\.")}</loc>\\s*<lastmod>)[^<]*(</lastmod>)`);
    if (!entry.test(xml)) {
      xml = xml.replace("</urlset>", `<url>\n  <loc>${loc}</loc>\n  <lastmod>${day}</lastmod>\n</url>\n</urlset>`);
    } else if (changing.includes(page)) {
      xml = xml.replace(entry, `$1${day}$2`);
    }
  }
  fs.writeFileSync(SITEMAP, xml);
}

// Writes game/<slug>.html for each game with a page, removes pages for games that no longer have
// one, and lists them in the sitemap. A game page's date is the day its latest giveaway began,
// so it only changes when the game is given away again.
const GAME_DIR = path.join(ROOT, "game");
// The signup form from index.html (the one shown when Mailjet's is blocked), in a language: the
// same swaps as the translated home pages (H[lang].page). The game pages show it under the answer.
function signupForm(lang) {
  const block = fs.readFileSync(INDEX, "utf8").match(/<div id="backup" hidden>[\s\S]*?<\/div>\s*(?=<script src="\/signup\.js")/)?.[0];
  if (!block) throw new Error("signup form (#backup) missing from index.html");
  let html = block.trim();
  if (lang !== "en") for (const [key, text] of Object.entries(H.en.page)) html = html.replace(phrase(text), () => H[lang].page[key]);
  return html;
}

function writeGamePages(games, now, allYears, info) {
  const pages = gamePages(games);
  // English in game/, the other languages in <prefix>/game/ (es/game/alien-isolation.html).
  const forms = Object.fromEntries(i18n.CODES.map((c) => [c, signupForm(c)]));
  for (const code of i18n.CODES) {
    const dir = path.join(ROOT, i18n.LANGS[code].prefix.slice(1), "game");
    fs.mkdirSync(dir, { recursive: true });
    const keep = new Set();
    for (const page of pages.values()) {
      const file = `${page.slug}.html`;
      keep.add(file);
      fs.writeFileSync(path.join(dir, file), game.render(page, pages, now, allYears, info, code, forms[code]));
    }
    for (const file of fs.readdirSync(dir)) if (file.endsWith(".html") && !keep.has(file)) fs.unlinkSync(path.join(dir, file));
  }

  let xml = fs.readFileSync(SITEMAP, "utf8");
  xml = xml.replace(/<url>\s*<loc>[^<]*\/game\/[^<]*<\/loc>[\s\S]*?<\/url>\n?/g, "");
  const today = now.toISOString().slice(0, 10);
  const entries = i18n.CODES.flatMap((code) =>
    [...pages.values()]
      .sort((a, b) => a.slug.localeCompare(b.slug))
      .map((page) => {
        const day = page.giveaways.find((g) => new Date(g.free_from) <= now)?.free_from.slice(0, 10) || today;
        return `<url>\n  <loc>${SITE}${i18n.LANGS[code].prefix}${page.path}</loc>\n  <lastmod>${day}</lastmod>\n</url>\n`;
      }),
  ).join("");
  fs.writeFileSync(SITEMAP, xml.replace("</urlset>", `${entries}</urlset>`));
  return pages.size;
}

(async () => {
  let games = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  let upcoming = null;
  let extras = fs.existsSync(EXTRAS_FILE) ? JSON.parse(fs.readFileSync(EXTRAS_FILE, "utf8")) : [];
  let info = gameInfo.load();
  if (!process.argv.includes("--no-fetch")) {
    const epic = await fetchFromEpic();
    upcoming = epic.upcoming;
    const result = merge(games, epic.entries);
    games = result.games;
    fs.writeFileSync(DATA_FILE, `${JSON.stringify(games, null, 2)}\n`);
    extras = await fetchExtras(games.filter((g) => g.free_until && new Date(g.free_until) > new Date()));
    fs.writeFileSync(EXTRAS_FILE, `${JSON.stringify(extras, null, 2)}\n`);
    info = await gameInfo.updateInfo(gamePages(games));
    console.log(`${result.added} new from Epic, ${extras.length} other free games`);
  }
  const now = new Date();
  fs.writeFileSync(OUT, render(games, now));
  const allYears = years(games);
  for (const y of allYears) fs.writeFileSync(path.join(ROOT, `${yearPath(y).slice(1)}.html`), render(games, now, y));
  // The same pages in other languages, in a folder each (es/free-games.html and so on).
  for (const code of i18n.CODES.filter((c) => c !== "en")) {
    const dir = path.join(ROOT, i18n.LANGS[code].prefix.slice(1));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "free-games.html"), render(games, now, undefined, code));
    fs.writeFileSync(path.join(dir, "epic-mystery-games.html"), mystery.render(games, now, code));
    for (const y of allYears) fs.writeFileSync(path.join(dir, `${yearPath(y).slice(1)}.html`), render(games, now, y, code));
  }
  fs.writeFileSync(path.join(ROOT, "epic-mystery-games.html"), mystery.render(games, now));
  updateHome(games, now, upcoming, extras, allYears);
  const untranslated = writeOtherPages((lang) => renderHome(games, now, upcoming, extras, [], lang));
  if (untranslated.size) console.warn(`::warning::translate in free-games/pages-i18n.json: ${[...untranslated].join(" | ")}`);
  updateSitemap(now, allYears[0], allYears);
  const missing = missingPhrases(fs.readFileSync(INDEX, "utf8"));
  if (missing.length) console.warn(`::warning::index.html changed: translate ${missing.join(", ")} in free-games/home-i18n.js`);
  const gameCount = writeGamePages(games, now, allYears, info);
  fitTitles();
  console.log(`${games.length} games -> free-games.html, ${allYears.length} year pages, epic-mystery-games.html, ${gameCount} game pages`);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
