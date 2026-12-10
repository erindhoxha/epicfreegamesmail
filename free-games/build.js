// Adds this week's and next week's free games from Epic's own feed to free-games/data.json,
// then writes free-games.html (page.js) and the "Free on Epic right now" part of index.html (home.js).
// Runs daily from .github/workflows/free-games-list.yml, and after each Mailjet draft. Sends nothing.
// Usage (from the repo root): node free-games/build.js [--no-fetch]
const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { steamPrice } = require("./steam-price");
const { DATA_FILE, normalise, merge } = require("./data");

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
  for (const game of res.data.data.Catalog.searchStore.elements) {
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
  return entries;
}

const { render } = require("./page");
const { renderHome } = require("./home");

const INDEX = path.join(__dirname, "..", "index.html");

// Replaces the "Free on Epic right now" section of the home page.
function updateHome(games, now) {
  const html = fs.readFileSync(INDEX, "utf8");
  const updated = html.replace(/<!-- free-now:start[\s\S]*?<!-- free-now:end -->/, renderHome(games, now));
  if (updated === html && !html.includes("free-now:start")) throw new Error("free-now markers missing from index.html");
  fs.writeFileSync(INDEX, updated);

  // The welcome page (shown after confirming a subscription) has the same section.
  const WELCOME = path.join(__dirname, "..", "welcome.html");
  if (fs.existsSync(WELCOME)) {
    const welcome = fs.readFileSync(WELCOME, "utf8");
    fs.writeFileSync(WELCOME, welcome.replace(/<!-- free-now:start[\s\S]*?<!-- free-now:end -->/, renderHome(games, now)));
  }
}

// Both pages change on every build, so tell search engines when they were last updated.
const SITEMAP = path.join(__dirname, "..", "sitemap.xml");
function updateSitemap(now) {
  const day = now.toISOString().slice(0, 10);
  let xml = fs.readFileSync(SITEMAP, "utf8");
  for (const loc of ["https://epicfreegamesmail.com/", "https://epicfreegamesmail.com/free-games.html"]) {
    const entry = new RegExp(`(<loc>${loc.replace(/[.]/g, "\\.")}</loc>\\s*<lastmod>)[^<]*(</lastmod>)`);
    if (!entry.test(xml)) throw new Error(`${loc} missing from sitemap.xml`);
    xml = xml.replace(entry, `$1${day}$2`);
  }
  fs.writeFileSync(SITEMAP, xml);
}

(async () => {
  let games = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  if (!process.argv.includes("--no-fetch")) {
    const result = merge(games, await fetchFromEpic());
    games = result.games;
    fs.writeFileSync(DATA_FILE, `${JSON.stringify(games, null, 2)}\n`);
    console.log(`${result.added} new from Epic`);
  }
  fs.writeFileSync(OUT, render(games, new Date()));
  updateHome(games, new Date());
  updateSitemap(new Date());
  console.log(`${games.length} games -> free-games.html`);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
