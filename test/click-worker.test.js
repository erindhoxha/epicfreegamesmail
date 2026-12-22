// Run with: npm test. Checks the click counter (click-worker/): it keeps only totals, and only for
// the three newsletters. No network or real database is used.
const test = require("node:test");
const assert = require("node:assert/strict");
const { summarize, topLinks } = require("../email-v2/click-countries");

const load = () => import("../click-worker/index.mjs");
const GAME = "https://store.epicgames.com/en-US/p/some-game";
const AD = "https://www.valormmo.com/?utm_source=epicfreegamesmail&utm_medium=email&utm_campaign=sponsor-valor-mmo-2026-12-24#download";
const click = (url, geo, more) => ({ event: "click", mj_campaign_id: 7, email: "player@example.com", ip: "203.0.113.9", url, geo, ...more });

function fakeDb({ fails = false } = {}) {
  const saved = [];
  return {
    saved,
    prepare: () => ({ bind: (...values) => values, all: async () => ({ results: [{ campaign: 7, sponsor: "", country: "US", clicks: 2 }] }) }),
    batch: async (rows) => {
      if (fails) throw new Error("database down");
      saved.push(...rows);
    },
  };
}
const post = (body, key = "k") =>
  new Request(`https://x.test/mailjet/${key}`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });

test("clicks are added up by country, with the sponsor's kept apart", async () => {
  const { tally } = await load();
  assert.deepEqual(tally([click(GAME, "US"), click(GAME, "US"), click(AD, "DE"), click(GAME, "")]), [
    { campaign: 7, sponsor: "", country: "US", clicks: 2 },
    { campaign: 7, sponsor: "sponsor-valor-mmo-2026-12-24", country: "DE", clicks: 1 },
    { campaign: 7, sponsor: "", country: "??", clicks: 1 },
  ]);
});

test("clicks in the Steam and GOG newsletters count too, with their sponsors", async () => {
  const { tally } = await load();
  const ad = "https://example.com/?utm_source=steamfreegamesmail&utm_campaign=sponsor-studio-2027-01-07";
  const rows = tally([click("https://store.steampowered.com/app/1/", "US"), click("https://www.gog.com/en/game/x", "US"), click(ad, "CA")]);
  assert.deepEqual(rows, [
    { campaign: 7, sponsor: "", country: "US", clicks: 2 },
    { campaign: 7, sponsor: "sponsor-studio-2027-01-07", country: "CA", clicks: 1 },
  ]);
});

test("other events, links from other emails and broken events are skipped", async () => {
  const { tally } = await load();
  const skipped = [
    click(GAME, "US", { event: "open" }),
    click("https://epicfreegamesmail.com/confirm#abc.def", "US"),
    click("https://freegamesmail.com/", "US"),
    click("https://notepicgames.com/", "US"),
    click("not a link", "US"),
    click(GAME, "US", { mj_campaign_id: 0 }),
    null,
  ];
  assert.deepEqual(tally(skipped), []);
});

test("Mailjet's events are saved without the email or IP address, single or grouped", async () => {
  const { default: worker } = await load();
  for (const body of [click(GAME, "US"), [click(GAME, "US")]]) {
    const DB = fakeDb();
    const res = await worker.fetch(post(body), { CLICKS_KEY: "k", DB });
    assert.equal(res.status, 200);
    assert.deepEqual(DB.saved, [[7, "", "US", 1]]);
  }
});

test("a wrong or missing key gets nothing", async () => {
  const { default: worker } = await load();
  const DB = fakeDb();
  assert.equal((await worker.fetch(post(click(GAME, "US"), "wrong"), { CLICKS_KEY: "k", DB })).status, 404);
  assert.equal((await worker.fetch(post(click(GAME, "US"), "undefined"), { DB })).status, 404);
  assert.equal((await worker.fetch(new Request("https://x.test/totals/wrong"), { CLICKS_KEY: "k", DB })).status, 404);
  assert.deepEqual(DB.saved, []);
});

test("unreadable events are accepted, so Mailjet stops resending; a database error isn't, so it retries", async () => {
  const { default: worker } = await load();
  assert.equal((await worker.fetch(post("{oops"), { CLICKS_KEY: "k", DB: fakeDb() })).status, 200);
  await assert.rejects(worker.fetch(post(click(GAME, "US")), { CLICKS_KEY: "k", DB: fakeDb({ fails: true }) }));
});

test("the report shows regions and countries", () => {
  const rows = [["US", 5], ["DE", 3], ["GB", 1], ["BR", 1]].map(([country, clicks]) => ({ country, clicks }));
  assert.equal(summarize(rows), "10 clicks: North America 50%, Europe 40%, Elsewhere 10%\n  US 5, DE 3, GB 1, BR 1");
});

test("clicks on a link used in several places in the email are added together", () => {
  const rows = [
    { URL: GAME, ClickedEventsCount: 9 },
    { URL: `${GAME}?utm_source=x`, ClickedEventsCount: 2 },
    { URL: AD, ClickedEventsCount: 4 },
    { URL: "https://www.gog.com/", ClickedEventsCount: 0 },
  ];
  assert.deepEqual(topLinks(rows), [
    ["store.epicgames.com/en-US/p/some-game", 11],
    ["sponsor-valor-mmo-2026-12-24", 4],
  ]);
});
