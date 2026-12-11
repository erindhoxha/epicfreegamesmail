// Screenshots this week's email into img/email.webp: the tilted email cards next to the
// headline on the home page. Uses the same games and template as the Mailjet draft, in the
// email's dark version (the site is navy only). Sends nothing.
// Needs Chrome or Chromium: set CHROME to its path, or it's looked up in the usual places.
// Usage (from the repo root): node email-v2/card.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { fetchItems } = require("./items");
const { buildHtml } = require("./template");
const sharp = require("sharp");

// WebP, about a tenth of the PNG's size: it's the biggest thing on the home page.
const OUT = path.join(__dirname, "..", "img", "email.webp");
// 600x780 CSS pixels at 2x gives the 1200x1560 image the page is styled for: the header and
// the first game, which is all the cards show.
const WIDTH = 600;
const HEIGHT = 780;

function findChrome() {
  const candidates = [
    process.env.CHROME,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find((c) => fs.existsSync(c));
  if (!found) throw new Error(`Chrome not found; set CHROME. Looked in: ${candidates.join(", ")}`);
  return found;
}

// The email follows the reader's light/dark setting; the card always shows the dark version.
// (examples.js does the same for the example pages.)
function darkOnly(html) {
  return html
    .replace('<meta name="color-scheme" content="light dark">', '<meta name="color-scheme" content="dark">')
    .replace(":root { color-scheme: light dark;", ":root { color-scheme: dark;")
    .replace("@media (prefers-color-scheme: dark) {", "@media all {")
    .replace("[[UNSUB_LINK_EN]]", "/");
}

(async () => {
  const items = await fetchItems();
  if (items.length === 0) throw new Error("No games found in the Epic feed; keeping the old card.");

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "efgm-card-"));
  const page = path.join(dir, "email.html");
  fs.writeFileSync(page, darkOnly(buildHtml(items, null)));
  const shot = path.join(dir, "email.png");

  execFileSync(
    findChrome(),
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--hide-scrollbars",
      "--force-device-scale-factor=2",
      `--window-size=${WIDTH},${HEIGHT}`,
      // Time for the game images to load from Epic's CDN.
      "--virtual-time-budget=15000",
      `--screenshot=${shot}`,
      `file://${page}`,
    ],
    { stdio: ["ignore", "ignore", "ignore"], timeout: 60000 },
  );
  if (!fs.existsSync(shot) || fs.statSync(shot).size < 50000) throw new Error("Screenshot missing or blank; keeping the old card.");

  await sharp(shot).webp({ quality: 80 }).toFile(OUT);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`${items[0].title} -> img/email.webp`);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
