// Shared helpers for free-games/data.json: the list of every game Epic has given away.
// Each entry: { title, url, image, original_price, currency, free_from, free_until, source }.
const path = require("path");

const DATA_FILE = path.join(__dirname, "data.json");

// "Mystery Game 1 - Holiday Sale" entries are placeholders until Epic reveals the game,
// and the revealed game is added the week it goes live, so placeholders are skipped.
const isPlaceholder = (title) => /mystery game/i.test(title);

function normalise(g) {
  if (!g.title || !g.free_from || isPlaceholder(g.title)) return null;
  const url = g.url && !g.url.includes("[]") ? g.url : "";
  return {
    title: g.title.trim(),
    url,
    image: g.image || "",
    original_price: g.original_price || null,
    currency: g.original_price ? g.currency || "USD" : null,
    free_from: new Date(g.free_from).toISOString(),
    free_until: g.free_until ? new Date(g.free_until).toISOString() : null,
    source: g.source,
  };
}

const day = (iso) => iso.slice(0, 10);
const simple = (title) => title.toLowerCase().replace(/[^a-z0-9]/g, "");

// The same giveaway can arrive from both sources with slightly different titles
// ("Firestone – Idle Clicker Online RPG" vs "Firestone Online Idle RPG"), so match on
// the start day plus either the title or the store link.
const sameGiveaway = (a, b) =>
  day(a.free_from) === day(b.free_from) && (simple(a.title) === simple(b.title) || (a.url && a.url === b.url));

function merge(existing, incoming) {
  const games = [...existing];
  let added = 0;
  for (const g of incoming) {
    const match = games.find((e) => sameGiveaway(e, g));
    if (match) {
      // Fill in what the existing entry lacks, e.g. Epic's image for a game imported without one.
      if (g.image && !match.image) match.image = g.image;
      if (g.url && !match.url) match.url = g.url;
      if (g.original_price && !match.original_price) Object.assign(match, { original_price: g.original_price, currency: g.currency });
      continue;
    }
    games.push(g);
    added++;
  }
  games.sort((a, b) => b.free_from.localeCompare(a.free_from) || a.title.localeCompare(b.title));
  return { games, added };
}

module.exports = { DATA_FILE, normalise, merge, isPlaceholder };
