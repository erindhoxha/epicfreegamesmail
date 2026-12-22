// Run with: npm test. Checks the click counter (click-worker/): it keeps only totals, and only for
// the three newsletters. No network or real database is used.
const test = require("node:test");
const assert = require("node:assert/strict");
const { summarize, topLinks } = require("../email-v2/click-countries");

globalThis.crypto ??= require("node:crypto").webcrypto; // Node 18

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

// ---- The dashboard

const signIn = (password, page = "/admin") => new Request(`https://x.test${page}`, { headers: password ? { Authorization: `Basic ${btoa(`admin:${password}`)}` } : {} });
const send = { campaign: 7, list: 10422731, date: "2026-12-24T16:20:00Z", subject: "Free <b>game</b>", sent: 1200, opened: 480, readers: 150, sponsors: { "sponsor-valor-mmo-2026-12-24": 31 } };
const dashboardDb = {
  prepare: (sql) => sql,
  batch: async () => [
    { results: [{ data: JSON.stringify(send) }] },
    { results: Object.entries({ DE: 40, US: 30, IN: 20, CA: 6, XK: 4 }).map(([country, clicks]) => ({ campaign: 7, sponsor: "", country, clicks })) },
    { results: [{ at: "2026-12-24T17:07:00Z" }] },
  ],
};

test("the dashboard needs the password, and is never open without one set", async () => {
  const { default: worker } = await load();
  const untouched = { prepare: () => assert.fail("read the database"), batch: () => assert.fail("read the database") };
  for (const [given, set] of [["", "right"], ["wrong", "right"], ["", undefined], ["undefined", undefined]]) {
    const res = await worker.fetch(signIn(given), { ADMIN_PASSWORD: set, CLICKS_KEY: "k", DB: untouched });
    assert.equal(res.status, 401);
    assert.match(res.headers.get("WWW-Authenticate"), /^Basic /);
    assert.match(res.headers.get("X-Robots-Tag"), /noindex/);
  }
});

test("the dashboard shows each send, and stays out of search engines and caches", async () => {
  const { default: worker } = await load();
  const res = await worker.fetch(signIn("right"), { ADMIN_PASSWORD: "right", DB: dashboardDb });
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.match(res.headers.get("X-Robots-Tag"), /noindex/);
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  for (const text of ["150 (13%)", "Germany", "sponsor-valor-mmo-2026-12-24: 31", "Free &lt;b&gt;game&lt;/b&gt;"]) assert.ok(html.includes(text), text);
  assert.ok(!html.includes("<b>game"));
  assert.match(html, /All 5 countries, 100 clicks/);
  assert.match(html, /<td>Kosovo<\/td><td class="r">4<\/td><td class="r">4\.0%<\/td>/);
  assert.match(html, /<summary>Germany 40%, United States 30%, India 20%<\/summary>/);
});

test("each newsletter has its own page, behind the same password", async () => {
  const { default: worker } = await load();
  const open = (page, password = "right") => worker.fetch(signIn(password, page), { ADMIN_PASSWORD: "right", CLICKS_KEY: "k", DB: dashboardDb });
  for (const page of ["/admin/epic", "/admin/steam", "/admin/gog", "/admin/nope"]) assert.equal((await open(page, "wrong")).status, 401);
  assert.equal((await open("/admin/nope")).status, 404);
  const headings = async (page) => [...(await (await open(page)).text()).matchAll(/<h2>([^<]*)/g)].map((m) => m[1]);
  assert.deepEqual(await headings("/admin"), ["All newsletters", "Epic", "Steam", "GOG"]);
  assert.deepEqual(await headings("/admin/epic"), ["Epic"]);
  assert.deepEqual(await headings("/admin/gog"), ["GOG"]);
});

test("each hour reads recent sends again and older ones once, within the free plan's limit", async () => {
  const { due } = await import("../click-worker/mailjet.mjs");
  const now = Date.parse("2026-12-24T18:00:00Z");
  const sent = (ID, daysAgo, ListID = 10422731) => ({ ID, ListID, SendStartAt: new Date(now - daysAgo * 86400000).toISOString() });
  const ids = (campaigns, saved = []) => due(campaigns, new Set(saved), now).map((c) => c.ID);
  assert.deepEqual(ids([sent(9, 1), sent(8, 2, null), sent(7, 20), sent(6, 30)], [9, 7]), [9, 6]);
  assert.equal(ids(Array.from({ length: 60 }, (_, i) => sent(100 - i, 10 + i))).length, 15);
});

test("a sponsor's clicks are added up across its image and button", async () => {
  const { sponsorClicks } = await import("../click-worker/mailjet.mjs");
  assert.deepEqual(sponsorClicks([{ URL: AD, ClickedEventsCount: 4 }, { URL: AD, ClickedEventsCount: 3 }, { URL: GAME, ClickedEventsCount: 9 }]), { "sponsor-valor-mmo-2026-12-24": 7 });
});
