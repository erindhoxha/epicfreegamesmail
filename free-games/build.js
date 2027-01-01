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

const INDEX = path.join(__dirname, "..", "index.html");

// Replaces the "Free on Epic right now" section of the home page.
function updateHome(games, now, upcoming, extras, allYears) {
  const html = fs.readFileSync(INDEX, "utf8");
  if (!html.includes("free-now:start")) throw new Error("free-now markers missing from index.html");
  // The description (and its copies for sharing) names this week's games, and the structured
  // data lists them, in the <script id="free-now-data"> before </head>.
  const head = homeHead(games, now);
  const quoted = head.description.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const updated = html
    .replace(/<!-- free-now:start[\s\S]*?<!-- free-now:end -->/, renderHome(games, now, upcoming, extras, allYears))
    .replace(/(name="description"\s+content=")[^"]*"/, `$1${quoted}"`)
    .replace(/(property="og:description"\s+content=")[^"]*"/, `$1${quoted}"`)
    .replace(/(name="twitter:description"\s+content=")[^"]*"/, `$1${quoted}"`)
    .replace(/\s*<script type="application\/ld\+json" id="free-now-data">[\s\S]*?<\/script>/, "")
    .replace("</head>", `    <script type="application/ld+json" id="free-now-data">${head.structuredData}</script>\n  </head>`);
  fs.writeFileSync(INDEX, updated);

  // The welcome page (shown after signing up) has the same section.
  const WELCOME = path.join(__dirname, "..", "welcome.html");
  if (fs.existsSync(WELCOME)) {
    const welcome = fs.readFileSync(WELCOME, "utf8");
    fs.writeFileSync(WELCOME, welcome.replace(/<!-- free-now:start[\s\S]*?<!-- free-now:end -->/, renderHome(games, now, upcoming, extras)));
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
  const changing = ["/", ...inEvery(["/free-games", yearPath(newestYear), "/epic-mystery-games"])];
  const listed = [...changing, ...inEvery(allYears.map(yearPath))];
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
function writeGamePages(games, now, allYears, info) {
  const pages = gamePages(games);
  fs.mkdirSync(GAME_DIR, { recursive: true });
  const keep = new Set();
  for (const page of pages.values()) {
    const file = `${page.slug}.html`;
    keep.add(file);
    fs.writeFileSync(path.join(GAME_DIR, file), game.render(page, pages, now, allYears, info));
  }
  for (const file of fs.readdirSync(GAME_DIR)) if (file.endsWith(".html") && !keep.has(file)) fs.unlinkSync(path.join(GAME_DIR, file));

  let xml = fs.readFileSync(SITEMAP, "utf8");
  xml = xml.replace(/<url>\s*<loc>[^<]*\/game\/[^<]*<\/loc>[\s\S]*?<\/url>\n?/g, "");
  const today = now.toISOString().slice(0, 10);
  const entries = [...pages.values()]
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map((page) => {
      const day = page.giveaways.find((g) => new Date(g.free_from) <= now)?.free_from.slice(0, 10) || today;
      return `<url>\n  <loc>${SITE}${page.path}</loc>\n  <lastmod>${day}</lastmod>\n</url>\n`;
    })
    .join("");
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
  updateSitemap(now, allYears[0], allYears);
  const gameCount = writeGamePages(games, now, allYears, info);
  console.log(`${games.length} games -> free-games.html, ${allYears.length} year pages, epic-mystery-games.html, ${gameCount} game pages`);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
