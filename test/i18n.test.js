// Run with: npm test. Checks the free games list and year pages in other languages
// (free-games/i18n.js and page.js). No network is used.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { LANGS, CODES, dateRange } = require("../free-games/i18n");
const { render } = require("../free-games/page");

const NOW = new Date("2027-01-01T12:00:00Z");
const giveaway = (title, from, until, more = {}) => ({
  title, url: "https://store.epicgames.com/en-US/p/x", image: "", original_price: 29.99, currency: "USD",
  free_from: `${from}T16:00:00.000Z`, free_until: `${until}T16:00:00.000Z`, source: "epic", ...more,
});
const GAMES = Array.from({ length: 12 }, (_, i) => giveaway(`Game ${i + 1}`, `2026-0${(i % 9) + 1}-05`, `2026-0${(i % 9) + 1}-12`));
GAMES.push(giveaway("PlateUp!", "2026-12-30", "2027-01-07"));

test("every language has every string English has", () => {
  for (const code of CODES) assert.deepEqual(Object.keys(LANGS[code]).sort(), Object.keys(LANGS.en).sort(), code);
});

test("plurals follow each language's rules", () => {
  assert.equal(LANGS.pl.games(1), "1 gra");
  assert.equal(LANGS.pl.games(3), "3 gry");
  assert.equal(LANGS.pl.games(17), "17 gier");
  assert.equal(LANGS.ru.games(101), "101 игра");
  assert.equal(LANGS.ru.games(17), "17 игр");
  assert.equal(LANGS.ar.games(2), "لعبتان");
});

test("Chinese and Japanese dates are written out", () => {
  const g = giveaway("X", "2026-11-19", "2026-11-26");
  assert.equal(dateRange("zh", g), "2026年11月19日 – 11月26日");
  assert.equal(dateRange("ja", g), "2026年11月19日～11月26日");
});

test("each language's page links to every other and is marked as that language", () => {
  const html = render(GAMES, NOW, 2026, "de");
  assert.match(html, /<html lang="de">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/epicfreegamesmail.com\/de\/epic-free-games-2026" \/>/);
  assert.equal((html.match(/rel="alternate" hreflang=/g) || []).length, CODES.length + 1);
  assert.match(html, /hreflang="x-default" href="https:\/\/epicfreegamesmail.com\/epic-free-games-2026"/);
  assert.match(html, /<a href="\/de\/free-games"/);
  assert.match(html, /\(die E-Mail ist auf Englisch\)/);
});

test("Arabic runs right to left and keeps game names in order", () => {
  const html = render(GAMES, NOW, 2026, "ar");
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /<bdi>PlateUp!<\/bdi>/);
});

test("the mystery games page in another language", () => {
  const mystery = require("../free-games/mystery");
  const { M } = require("../free-games/mystery-i18n");
  for (const code of CODES) assert.deepEqual(Object.keys(M[code]).sort(), Object.keys(M.en).sort(), code);
  const days = [1, 2, 3].map((d) => giveaway(`Day ${d}`, `2025-12-${18 + d}`, `2025-12-${19 + d}`));
  const html = mystery.render([...GAMES, ...days], NOW, "ru");
  assert.match(html, /<link rel="canonical" href="https:\/\/epicfreegamesmail.com\/ru\/epic-mystery-games" \/>/);
  assert.match(html, /3 дня · 3 игры/);
  assert.match(html, /День 1 · /);
});

test("the home page: every English text is still in index.html, and every language has them all", () => {
  const fs = require("fs");
  const path = require("path");
  const { H, missingPhrases } = require("../free-games/home-i18n");
  assert.deepEqual(missingPhrases(fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8")), []);
  for (const code of CODES) {
    assert.deepEqual(Object.keys(H[code].page).sort(), Object.keys(H.en.page).sort(), `${code} page`);
    assert.deepEqual(Object.keys(H[code].section).sort(), Object.keys(H.en.section).sort(), `${code} section`);
    // A " in a text would end the JSON-LD string or the attribute it's used in.
    for (const [key, text] of Object.entries(H[code].page)) if (!/^<|^>|<\/a>$/.test(text)) assert.ok(!text.includes('"'), `${code} ${key}`);
  }
});

test("the game pages in another language", () => {
  const { G } = require("../free-games/game-i18n");
  for (const code of CODES) assert.deepEqual(Object.keys(G[code]).sort(), Object.keys(G.en).sort(), code);
  const { gamePages } = require("../free-games/data");
  const game = require("../free-games/game");
  const list = [giveaway("Alien: Isolation", "2026-11-19", "2026-11-26"), giveaway("Alien: Isolation", "2025-03-01", "2025-03-08")];
  const pages = gamePages(list);
  const info = { "alien-isolation": { description: "Horror in space.", source: "epic", t: { es: "Terror en el espacio." } } };
  const es = game.render(pages.get("alienisolation"), pages, NOW, [2025, 2026], info, "es");
  assert.match(es, /<html lang="es">/);
  assert.match(es, /<link rel="canonical" href="https:\/\/epicfreegamesmail.com\/es\/game\/alien-isolation" \/>/);
  assert.match(es, /Ahora mismo no.<\/strong> Epic ha regalado Alien: Isolation 2 veces/);
  assert.match(es, /<p class="about">Terror en el espacio.<\/p>/);
  const de = game.render(pages.get("alienisolation"), pages, NOW, [2025, 2026], info, "de");
  assert.match(de, /<p class="about" lang="en">Horror in space.<\/p>/);
});

test("the advertise, privacy and terms pages have every text in every language", () => {
  const pageI18n = require("../free-games/page-i18n");
  const dict = pageI18n.readDict(path.join(__dirname, "..", "free-games", "pages-i18n.json"));
  const names = [["Epic Free Games Mail", "{site}"], ["EpicFreeGamesMail", "{siteId}"], ["epicfreegamesmail.com", "{domain}"]];
  for (const page of ["advertise", "privacy-policy", "terms-and-conditions"]) {
    const html = fs.readFileSync(path.join(__dirname, "..", `${page}.html`), "utf8").replace(/<!-- lang-menu:start -->[\s\S]*?<!-- lang-menu:end -->/, "");
    for (const key of pageI18n.texts(html, names).filter((k) => /\p{L}/u.test(k.replace(/<\/?\d+\/?>|\{\w+\}/g, "")))) {
      for (const code of CODES.filter((c) => c !== "en")) assert.ok(dict[key]?.[code], `${page} (${code}): ${key.slice(0, 60)}`);
    }
  }
});

test("a translated page links to the pages in its own language", () => {
  const es = fs.readFileSync(path.join(__dirname, "..", "es", "privacy-policy.html"), "utf8");
  assert.match(es, /<html lang="es">/);
  assert.match(es, /href="\/es\/advertise"/);
  assert.match(es, /<link rel="canonical" href="https:\/\/epicfreegamesmail.com\/es\/privacy-policy" \/>/);
  assert.doesNotMatch(es, /Back to Home|What Information Do We Collect/);
  const game = fs.readdirSync(path.join(__dirname, "..", "de", "game"))[0];
  assert.match(fs.readFileSync(path.join(__dirname, "..", "de", "game", game), "utf8"), /href="\/de\/privacy-policy"/);
});
