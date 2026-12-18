// Run with: npm test. Checks the "Also free on Epic" games (free-games/extras.js). No network is used.
const test = require("node:test");
const assert = require("node:assert/strict");
const axios = require("axios");
const { fetchExtras } = require("../free-games/extras");
const { buildHtml } = require("../email-v2/template");

const NOW = new Date("2030-01-01T12:00:00Z"); // far from anything in data.json
const listing = (title, slug, more = {}) => ({
  title, type: "Game", status: "Active", platforms: "PC, Epic Games Store", worth: "$4.99",
  image: "", end_date: "2030-01-10 23:59:00", open_giveaway_url: `https://www.gamerpower.com/open/${slug}`, ...more,
});

// Answers GamerPower's list with these games, and its links with a redirect to the given page.
function fake(t, list, target = (slug) => `https://store.epicgames.com/p/${slug}`) {
  t.mock.method(axios, "get", async (url) =>
    url.includes("/api/") ? { data: list } : { status: 301, headers: { location: target(url.split("/").pop()) }, data: "" });
}

test("cleans the title and links straight to Epic", async (t) => {
  fake(t, [listing("Bunnyhop (Epic Games) Giveaway", "bunnyhop-a1")]);
  const [g] = await fetchExtras([], NOW);
  assert.equal(g.title, "Bunnyhop");
  assert.equal(g.url, "https://store.epicgames.com/en-US/p/bunnyhop-a1");
  assert.equal(g.original_price, 4.99);
});

test("leaves out Epic's own free games, add-ons, phone games, and games ending today or never", async (t) => {
  fake(t, [
    listing("Skull and Bones (Epic Games) Giveaway", "skull"),
    listing("Some Pack (Epic Games) Giveaway", "pack", { type: "DLC" }),
    listing("Phone Game (Mobile) Giveaway", "phone", { platforms: "Epic Games Store, Android, iOS" }),
    listing("Last Day (Epic Games) Giveaway", "last", { end_date: "2030-01-01 23:59:00" }),
    listing("Open Beta Giveaway", "beta", { end_date: "N/A" }),
  ]);
  assert.deepEqual(await fetchExtras([{ title: "Skull and Bones Deluxe Edition", url: "" }], NOW), []);
});

test("leaves out links that don't go to a game's page on Epic", async (t) => {
  fake(t, [listing("Elsewhere Giveaway", "x")], () => "https://example.com/p/x");
  assert.deepEqual(await fetchExtras([], NOW), []);
});

test("doesn't fail when GamerPower is down", async (t) => {
  t.mock.method(axios, "get", async () => { throw new Error("down"); });
  assert.ok(Array.isArray(await fetchExtras([], NOW)));
});

test("the email has the grid, with GamerPower's credit, only when there are extra games", () => {
  const g = { title: "A & B", url: "https://store.epicgames.com/en-US/p/a", image: "", original_price: 5, free_until: "2030-01-10T23:59:00.000Z" };
  const html = buildHtml([], null, [g]);
  assert.match(html, /Also free on Epic/);
  assert.match(html, /A &amp; B/);
  assert.match(html, /href="https:\/\/www\.gamerpower\.com"/);
  assert.doesNotMatch(buildHtml([], null), /Also free on Epic/);
});
