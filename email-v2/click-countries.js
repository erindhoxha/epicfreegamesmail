// Shows the clicks for the last few sends of the Epic, Steam and GOG newsletters: how many readers
// clicked, which links, and from which countries. Readers and links come from Mailjet, for any send.
// Countries come from click-worker/ (set up as in its README), only for clicks since it was turned on.
// Countries and links count every click, so they add up to more than the number of readers.
// Only reads data. Usage (from the repo root):
//   node email-v2/click-countries.js [sends of each newsletter, default 5]
const path = require("path");

// Europe including the UK, Türkiye and Ukraine; North America as US, Canada and Mexico.
const EUROPE = new Set(
  ("AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT " +
    "NL NO PL PT RO RS RU SE SI SK SM TR UA VA XK").split(" "),
);
const NORTH_AMERICA = new Set(["US", "CA", "MX"]);

const region = (c) => (c === "??" ? "Unknown" : NORTH_AMERICA.has(c) ? "North America" : EUROPE.has(c) ? "Europe" : "Elsewhere");

// "120 clicks: Europe 50%, ..." and the top countries, from [{ country, clicks }].
function summarize(rows) {
  const total = rows.reduce((sum, r) => sum + r.clicks, 0);
  const add = (name) => {
    const sums = {};
    for (const r of rows) sums[name(r.country)] = (sums[name(r.country)] || 0) + r.clicks;
    return Object.entries(sums).sort((a, b) => b[1] - a[1]);
  };
  const share = (n) => `${Math.round((100 * n) / total)}%`;
  return [
    `${total} click${total === 1 ? "" : "s"}: ${add(region).map(([name, n]) => `${name} ${share(n)}`).join(", ")}`,
    `  ${add((c) => c).slice(0, 10).map(([c, n]) => `${c} ${n}`).join(", ")}`,
  ].join("\n");
}

// [link, clicks], most clicked first. A sponsor's link is shown by its tag. rows: Mailjet's link-click statistics.
function topLinks(rows) {
  const sums = {};
  for (const r of rows) {
    let name = r.URL;
    try {
      const url = new URL(r.URL);
      const tag = url.searchParams.get("utm_campaign") || "";
      name = tag.startsWith("sponsor-") ? tag : `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/$/, "")}`;
    } catch {} // not a web address: show it as it is
    if (r.ClickedEventsCount) sums[name] = (sums[name] || 0) + r.ClickedEventsCount;
  }
  return Object.entries(sums).sort((a, b) => b[1] - a[1]);
}

const NEWSLETTERS = { 10422731: "EPIC", 10597921: "STEAM", 10608265: "GOG" }; // Mailjet list ids
const DAYS_BACK = 90;

async function main() {
  require("dotenv").config({ path: path.join(__dirname, "../.env") });
  const Mailjet = require("node-mailjet");
  const { MJ_APIKEY_PUBLIC, MJ_APIKEY_PRIVATE, CLICKS_URL, CLICKS_KEY } = process.env;
  if (!MJ_APIKEY_PUBLIC || !MJ_APIKEY_PRIVATE) throw new Error("MJ_APIKEY_PUBLIC / MJ_APIKEY_PRIVATE missing");
  if (!CLICKS_URL || !CLICKS_KEY) throw new Error("CLICKS_URL / CLICKS_KEY missing (see click-worker/README.md)");
  const count = Number(process.argv[2]) || 5;
  const mailjet = Mailjet.apiConnect(MJ_APIKEY_PUBLIC, MJ_APIKEY_PRIVATE);
  const get = async (resource, query) => (await mailjet.get(resource, { version: "v3" }).request({}, query)).body.Data;

  const res = await fetch(`${CLICKS_URL.replace(/\/$/, "")}/totals/${CLICKS_KEY}`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`the click counter answered HTTP ${res.status}`);
  const rows = await res.json();

  // Test copies and welcome emails are campaigns too, but have no list.
  const FromTS = Math.floor(Date.now() / 1000) - DAYS_BACK * 24 * 3600;
  const campaigns = await get("campaign", { FromTS, Sort: "ID DESC", Limit: 1000 });

  for (const [list, name] of Object.entries(NEWSLETTERS)) {
    const sends = campaigns.filter((c) => c.ListID === Number(list)).slice(0, count);
    console.log(`\n===== ${name} =====`);
    if (sends.length === 0) console.log(`No sends in the last ${DAYS_BACK} days.`);
    for (const s of sends) {
      const [[totals = {}], links] = await Promise.all([
        get("statcounters", { SourceId: s.ID, CounterSource: "Campaign", CounterTiming: "Message", CounterResolution: "Lifetime" }),
        get("statistics/link-click", { CampaignId: s.ID, Limit: 100 }),
      ]);
      const sent = totals.MessageSentCount || 0;
      const readers = totals.MessageClickedCount || 0;
      const rate = sent ? ` (${Math.round((100 * readers) / sent)}%)` : "";
      console.log(`\n${String(s.SendStartAt).slice(0, 10)}  ${s.Subject}`);
      console.log(`  ${readers} of ${sent} readers clicked${rate}`);
      const top = topLinks(links);
      for (const [link, n] of top.filter(([l], i) => i < 3 || l.startsWith("sponsor-"))) console.log(`  ${String(n).padStart(4)}  ${link}`);
      const mine = rows.filter((r) => r.campaign === s.ID);
      if (mine.length) console.log(`  Countries, ${summarize(mine)}`);
      for (const tag of new Set(mine.map((r) => r.sponsor).filter(Boolean)))
        console.log(`  Countries for ${tag}, ${summarize(mine.filter((r) => r.sponsor === tag))}`);
    }
    const all = rows.filter((r) => sends.some((s) => s.ID === r.campaign));
    if (all.length) console.log(`\nCountries for all of these, ${summarize(all)}`);
  }
}

if (require.main === module)
  main().catch((err) => {
    console.error(err.statusCode ? `Mailjet ${err.statusCode}: ${err.message}` : err.message);
    process.exit(1);
  });

module.exports = { summarize, topLinks };
