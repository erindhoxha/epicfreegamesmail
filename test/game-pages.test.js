// Run with: npm test. Checks the pages for games Epic gave away more than once (free-games/game.js)
// and how the lists link to them. No network is used.
const test = require("node:test");
const assert = require("node:assert/strict");
const { slugify, gamePages } = require("../free-games/data");
const game = require("../free-games/game");
const { row } = require("../free-games/page");

const giveaway = (title, from, until, more = {}) => ({
  title, url: `https://store.epicgames.com/en-US/p/${slugify(title)}`, image: "", original_price: null, currency: null,
  free_from: `${from}T16:00:00.000Z`, free_until: until ? `${until}T16:00:00.000Z` : null, source: "epic", ...more,
});

const GAMES = [
  giveaway("Alien: Isolation", "2030-01-10", "2030-01-17", { original_price: 39.99, currency: "USD" }),
  giveaway("Alien: Isolation", "2026-11-19", "2026-11-26"),
  giveaway("Alien: Isolation", "2020-12-21", "2020-12-22"),
  giveaway("Only Once", "2026-11-19", "2026-11-26"),
];
const page = () => gamePages(GAMES).get("alienisolation");

test("makes readable page addresses from store titles", () => {
  assert.equal(slugify("Alien: Isolation"), "alien-isolation");
  assert.equal(slugify("LEGO® Star Wars™: The Skywalker Saga"), "lego-star-wars-the-skywalker-saga");
  assert.equal(slugify("Abzû"), "abzu");
  assert.equal(slugify("Sorry We're Closed"), "sorry-were-closed");
  assert.equal(slugify("Cave Story+"), "cave-story-plus");
  assert.equal(slugify("F.I.S.T.: Forged In S. Torch"), "fist-forged-in-s-torch");
});

test("only games given away more than once get a page", () => {
  const pages = gamePages(GAMES);
  assert.deepEqual([...pages.keys()], ["alienisolation"]);
  assert.equal(page().path, "/game/alien-isolation");
  assert.equal(page().giveaways.length, 3);
});

test("answers whether it's free now, coming up, or not", () => {
  const render = (now) => game.render(page(), gamePages(GAMES), new Date(now), [2020, 2026, 2030]);
  assert.match(render("2030-01-12T00:00:00Z"), /Yes, it's free right now<\/strong>, until January 17, 2030/);
  assert.match(render("2030-01-05T00:00:00Z"), /Not yet, but it will be/);
  const pastOnly = gamePages(GAMES.slice(1));
  const past = game.render(pastOnly.get("alienisolation"), pastOnly, new Date("2027-01-01T00:00:00Z"), [2020, 2026]);
  assert.match(past, /Not right now.<\/strong> Epic has given Alien: Isolation away for free twice, most recently Nov 19 – Nov 26, 2026/);
  assert.match(past, /<title>Is Alien: Isolation Free on Epic Games\? All 2 Giveaway Dates<\/title>/);
  assert.match(past, /href="\/epic-free-games-2020#december-2020"/);
  assert.match(past, /"@type":"BreadcrumbList"/);
});

test("lists link past giveaways to the game's page, and current ones to Epic", () => {
  const pages = gamePages(GAMES);
  const now = new Date("2030-01-12T00:00:00Z");
  assert.match(row(GAMES[1], now, pages), /href="\/game\/alien-isolation"/);
  assert.match(row(GAMES[0], now, pages), /href="https:\/\/store\.epicgames\.com\/en-US\/p\/alien-isolation" target="_blank"/);
  assert.match(row(GAMES[3], now, pages), /href="https:\/\/store\.epicgames\.com/);
});
