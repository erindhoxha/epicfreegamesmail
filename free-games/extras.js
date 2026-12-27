// Other games that are free to keep on the Epic Games Store right now, but aren't Epic's own weekly or
// holiday giveaway: usually the developer's own 100% discount. Epic's feed leaves these out, so they come
// from GamerPower's public list. Shown in a small "Also free on Epic" grid in the email
// (email-v2/template.js) and on the home page (home.js). They're kept out of data.json, so they don't
// count in the history or the year pages.
// GamerPower's API is free to use, also commercially, with a link back: keep the credit in the footer of both.
const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { DATA_FILE } = require("./data");

const API = "https://www.gamerpower.com/api/giveaways?platform=epic-games-store&type=game&sort-by=date";
// The last list that worked, used if GamerPower is down. Written by build.js.
const EXTRAS_FILE = path.join(__dirname, "extras.json");
const MAX = 6;
const DAY = 24 * 60 * 60 * 1000;

// Games to leave out, e.g. poor ones. Any spelling of the title works ("bunny hop", "Bunnyhop").
// PInlody Midnight Gold and Wondering Heart: small games their developer gives away again and again.
const SKIP = ["PInlody Midnight Gold", "Wondering Heart"];

const simple = (title) => title.toLowerCase().replace(/[^a-z0-9]/g, "");
const slug = (url = "") => (url.match(/\/(?:p|bundles)\/([^/?#]+)/) || [])[1];

// "Bunnyhop (Epic Games) Giveaway" -> "Bunnyhop"
const cleanTitle = (title) =>
  title.replace(/\s*\bgiveaway\s*$/i, "").replace(/\s*\((?:epic games(?: store)?|pc)\)\s*$/i, "").trim();

// GamerPower gives no time zone, so only the date is shown, and a game is dropped on its last day.
const stillFree = (g, now) => new Date(g.free_until) - now > DAY;

// Also matches "Skull and Bones" with "Skull and Bones Deluxe Edition".
function sameGame(a, b) {
  const [x, y] = [simple(a.title), simple(b.title)];
  return (x && y && (x.startsWith(y) || y.startsWith(x))) || (slug(a.url) && slug(a.url) === slug(b.url));
}

// GamerPower's link redirects to the game's page on Epic. Link there directly, and skip anything that
// isn't a game's store page (phone-only games, key giveaways on other sites).
async function epicUrl(link) {
  const res = await axios.get(link, { maxRedirects: 0, timeout: 15000, validateStatus: (s) => s < 400 });
  const to = new URL(res.headers.location || "", link);
  return to.hostname === "store.epicgames.com" && slug(to.pathname) ? `https://store.epicgames.com/en-US/p/${slug(to.pathname)}` : "";
}

async function fetchAll(now) {
  const res = await axios.get(API, { timeout: 15000 });
  if (!Array.isArray(res.data)) throw new Error("unexpected answer");
  const found = [];
  for (const g of res.data) {
    if (g.type !== "Game" || g.status !== "Active" || !/\bPC\b/.test(g.platforms)) continue;
    const end = new Date(`${String(g.end_date).replace(" ", "T")}Z`);
    if (isNaN(end) || end - now <= DAY) continue; // no end date: always free, not a giveaway
    const url = await epicUrl(g.open_giveaway_url).catch(() => "");
    if (!url) continue;
    const price = Number(String(g.worth).replace(/^\$/, ""));
    found.push({
      title: cleanTitle(g.title),
      url,
      image: g.image || "",
      original_price: price || null,
      currency: price ? "USD" : null,
      free_until: end.toISOString(),
    });
  }
  return found;
}

// official: Epic's own free games ({ title, url }) to leave out, on top of the recent ones in data.json.
// Never throws: without GamerPower it falls back to the saved list, so the email and site still go out.
async function fetchExtras(official = [], now = new Date()) {
  let all;
  try {
    all = await fetchAll(now);
  } catch (err) {
    console.log(`::warning::GamerPower didn't work (${err.message}); using the saved list of extra games`);
    all = fs.existsSync(EXTRAS_FILE) ? JSON.parse(fs.readFileSync(EXTRAS_FILE, "utf8")) : [];
  }
  const recent = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")).filter((g) => now - new Date(g.free_from) < 30 * DAY);
  const known = [...official, ...recent];
  return all
    .filter((g) => stillFree(g, now) && !known.some((k) => sameGame(k, g)) && !SKIP.some((s) => simple(s) === simple(g.title)))
    .sort((a, b) => a.free_until.localeCompare(b.free_until) || a.title.localeCompare(b.title))
    .slice(0, MAX);
}

module.exports = { fetchExtras, EXTRAS_FILE, cleanTitle, sameGame };
