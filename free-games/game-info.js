// What each game page says about the game itself: a short description, the developer and the
// publisher. Looked up once per game, from Epic's store page for the game and, when Epic has
// no such page any more (newer store links, delisted games), from Steam. Saved in
// free-games/game-info.json, so the daily build only looks up games that are new to it. A game
// neither store knows is saved as not found and tried again a month later.
const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { splitEdition } = require("./steam-price");

const INFO_FILE = path.join(__dirname, "game-info.json");
const RETRY_DAYS = 30;

const simple = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Store text can carry Markdown, HTML entities, "™" and runs of spaces.
const tidy = (s = "") =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/[#*_`>]+/g, " ")
    .replace(/\s*[◾•▪■]\s*/g, ", ")
    .replace(/:\s*,\s*/g, ": ")
    .replace(/\.{3,}/g, "…")
    .replace(/\s+/g, " ")
    .trim();

// The first sentences of a description, up to about 300 characters.
function short(s) {
  const text = tidy(s);
  if (text.length <= 320) return text;
  const sentences = text.match(/[^.!?…]+[.!?…]+["'”’)]*\s*/g) || [text];
  let out = "";
  for (const sentence of sentences) {
    if (out && (out + sentence).length > 320) break;
    out += sentence;
  }
  return out.length > 320 ? `${out.slice(0, out.lastIndexOf(" ", 300))}…` : out.trim();
}

async function fromEpic(page) {
  const url = page.giveaways.find((g) => g.url && !/\/home$/.test(g.url))?.url;
  const slug = url?.match(/\/(?:p|bundles)\/([^/?#]+)/)?.[1];
  if (!slug) return null;
  const res = await axios.get(`https://store-content.ak.epicgames.com/api/en-US/content/products/${slug}`, {
    timeout: 15000,
    validateStatus: () => true,
  });
  const entries = (res.data?.pages || []).filter((p) => p.data?.about?.shortDescription || p.data?.about?.description);
  const abouts = entries.map((p) => p.data.about);
  // A product has an entry per edition and add-on, plus its home page, which is about the game
  // itself. Use that; then one named like the giveaway; then the base game (the shortest name
  // that isn't a pack, bundle or DLC).
  const { base } = splitEdition(page.title.replace(/[®™]/g, ""));
  const extra = /\b(pack|bundle|skins?|dlc|upgrade|soundtrack|season pass|expansion)\b/i;
  const about =
    entries.find((p) => p.type === "productHome")?.data.about ||
    abouts.find((a) => simple(a.title || "") === simple(page.title)) ||
    abouts.find((a) => simple(a.title || "") === simple(base)) ||
    abouts.filter((a) => !extra.test(a.title || "")).sort((a, b) => (a.title || "").length - (b.title || "").length)[0];
  if (!about) return null;
  return {
    description: short(about.shortDescription || about.description),
    developer: tidy(about.developerAttribution),
    publisher: tidy(about.publisherAttribution),
    source: "epic",
  };
}

async function fromSteam(page) {
  const { base } = splitEdition(page.title.replace(/[®™]/g, ""));
  const search = await axios.get("https://store.steampowered.com/api/storesearch/", {
    params: { term: base, cc: "us", l: "en" },
    timeout: 10000,
  });
  const app = (search.data.items || []).find((i) => simple(i.name) === simple(base));
  if (!app) return null;
  const res = await axios.get("https://store.steampowered.com/api/appdetails", {
    params: { appids: app.id, cc: "us", l: "en" },
    timeout: 10000,
  });
  const data = res.data[app.id]?.data;
  if (!data?.short_description) return null;
  return {
    description: short(data.short_description),
    developer: tidy((data.developers || []).join(", ")),
    publisher: tidy((data.publishers || []).join(", ")),
    source: "steam",
  };
}

const EDITION_TEXT = /\b(edition|bundle) includes\b|includes the following|\bthis bundle\b|\bbundle includes\b|\bskins?\b/i;

const load = () => (fs.existsSync(INFO_FILE) ? JSON.parse(fs.readFileSync(INFO_FILE, "utf8")) : {});

// Looks up the pages' games that aren't saved yet (or weren't found a month ago), saves them,
// and returns every saved entry by slug. Never fails the build: a game that can't be looked
// up just has no description until a later run finds one.
async function updateInfo(pages, now = new Date()) {
  const info = load();
  for (const page of pages.values()) {
    const saved = info[page.slug];
    if (saved?.description) continue;
    if (saved && now - new Date(saved.checked) < RETRY_DAYS * 864e5) continue;
    let found = null;
    try {
      found = await fromEpic(page);
      // Epic's page is sometimes only for the edition or bundle that was given away ("The Deluxe
      // Edition includes…"), which says little about the game; Steam's is usually about the game.
      if (!found || EDITION_TEXT.test(found.description)) found = (await fromSteam(page)) || found;
    } catch {
      found = null;
    }
    info[page.slug] = found?.description ? found : { checked: now.toISOString().slice(0, 10) };
  }
  const sorted = Object.fromEntries(Object.entries(info).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(INFO_FILE, `${JSON.stringify(sorted, null, 2)}\n`);
  return sorted;
}

module.exports = { updateInfo, load, tidy, short, INFO_FILE };
