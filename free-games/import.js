// Loads past Epic giveaways (Dec 2018 onwards) from the yearly files in free-games/history/
// into free-games/data.json. Games already in data.json are kept as they are (with their
// images), so running it again only adds what's missing. New games after that come from
// Epic's own feed in build.js. The images listed in the history files are not used.
// Usage (from the repo root): node free-games/import.js
const fs = require("fs");
const path = require("path");
const { DATA_FILE, normalise, merge } = require("./data");

const HISTORY_DIR = path.join(__dirname, "history");

const existing = fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) : [];
const imported = [];
for (const file of fs.readdirSync(HISTORY_DIR).filter((f) => /^\d{4}\.json$/.test(f)).sort()) {
  const games = JSON.parse(fs.readFileSync(path.join(HISTORY_DIR, file), "utf8")).games || [];
  imported.push(...games.map((g) => normalise({ ...g, image: "", source: "history" })).filter(Boolean));
  console.log(`${file}: ${games.length}`);
}
const { games, added } = merge(existing, imported);
fs.writeFileSync(DATA_FILE, `${JSON.stringify(games, null, 2)}\n`);
console.log(`${added} added, ${games.length} total -> ${path.relative(process.cwd(), DATA_FILE)}`);
