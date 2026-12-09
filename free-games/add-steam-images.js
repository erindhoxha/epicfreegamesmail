// One-time: gives past giveaways in free-games/data.json a picture, using the game's
// header image on Steam (most Epic giveaways are also sold on Steam). Steam app IDs come
// from josephmate/EpicFreeGamesList, an archive of Epic's free games with Steam links.
// Each image is checked before it's saved. Games already with an image are left alone,
// and new games get Epic's own image from build.js, so this doesn't need to run again.
// Usage (from the repo root): node free-games/add-steam-images.js
const fs = require("fs");
const axios = require("axios");
const { DATA_FILE } = require("./data");

const ARCHIVE = "https://raw.githubusercontent.com/josephmate/EpicFreeGamesList/main/epic_free_games.json";
const steamImage = (appId) =>
  `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`;

const simple = (title) => title.toLowerCase().replace(/[^a-z0-9]/g, "");
const slugOf = (url) => (url ? url.replace(/\/$/, "").split("/").pop() : "");

async function exists(url) {
  try {
    const res = await axios.head(url, { timeout: 15000, validateStatus: () => true });
    return res.status === 200 && String(res.headers["content-type"]).startsWith("image/");
  } catch {
    return false;
  }
}

(async () => {
  const games = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  const archive = (await axios.get(ARCHIVE, { timeout: 60000 })).data;

  // Steam app ID by title and by Epic store slug.
  const byKey = new Map();
  for (const a of archive) {
    const appId = a.steamUrl?.match(/\/app\/(\d+)/)?.[1];
    if (!appId) continue;
    for (const key of [simple(a.gameTitle), a.urlSlug, a.productSlug, a.mappingSlug]) {
      if (key && !byKey.has(key)) byKey.set(key, appId);
    }
  }

  const checked = new Map(); // appId -> image URL or null, so repeat giveaways are checked once
  let added = 0;
  let missing = 0;
  for (const g of games) {
    if (g.image) continue;
    const appId = byKey.get(simple(g.title)) || byKey.get(slugOf(g.url));
    if (!appId) {
      missing++;
      continue;
    }
    if (!checked.has(appId)) checked.set(appId, (await exists(steamImage(appId))) ? steamImage(appId) : null);
    if (checked.get(appId)) {
      g.image = checked.get(appId);
      added++;
    } else {
      missing++;
    }
  }

  fs.writeFileSync(DATA_FILE, `${JSON.stringify(games, null, 2)}\n`);
  console.log(`${added} images added, ${missing} games without one (they get a letter tile)`);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
