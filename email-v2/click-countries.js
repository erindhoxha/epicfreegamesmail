// Shows which countries newsletter clicks came from, for the last few sends and any sponsor in them.
// The totals come from click-worker/ (set up as in its README); it only counts sends made since then.
// It counts every click, so its totals are higher than Mailjet's, which count each reader once.
// Only reads data. Usage (from the repo root): node email-v2/click-countries.js [sends, default 5]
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

async function main() {
  require("dotenv").config({ path: path.join(__dirname, "../.env") });
  const Mailjet = require("node-mailjet");
  const { MJ_APIKEY_PUBLIC, MJ_APIKEY_PRIVATE, CLICKS_URL, CLICKS_KEY } = process.env;
  if (!MJ_APIKEY_PUBLIC || !MJ_APIKEY_PRIVATE) throw new Error("MJ_APIKEY_PUBLIC / MJ_APIKEY_PRIVATE missing");
  if (!CLICKS_URL || !CLICKS_KEY) throw new Error("CLICKS_URL / CLICKS_KEY missing (see click-worker/README.md)");
  const count = Number(process.argv[2]) || 5;

  const res = await fetch(`${CLICKS_URL.replace(/\/$/, "")}/totals/${CLICKS_KEY}`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`the click counter answered HTTP ${res.status}`);
  const rows = await res.json();

  // Only sends to the newsletter's list: test copies and welcome emails are campaigns too.
  const LIST_ID = 10422731;
  const mailjet = Mailjet.apiConnect(MJ_APIKEY_PUBLIC, MJ_APIKEY_PRIVATE);
  const ids = [...new Set(rows.map((r) => r.campaign))].sort((a, b) => b - a);
  const sends = [];
  for (const id of ids) {
    if (sends.length === count) break;
    const found = await mailjet.get("campaign", { version: "v3" }).id(id).request();
    const campaign = found.body.Data[0];
    if (campaign?.ListID === LIST_ID) sends.push(campaign);
  }
  if (sends.length === 0) return console.log("No newsletter clicks counted yet.");

  for (const s of sends) {
    const mine = rows.filter((r) => r.campaign === s.ID);
    console.log(`\n${String(s.SendStartAt).slice(0, 10)}  ${s.Subject}\n${summarize(mine)}`);
    for (const tag of new Set(mine.map((r) => r.sponsor).filter(Boolean)))
      console.log(`Sponsor ${tag}: ${summarize(mine.filter((r) => r.sponsor === tag))}`);
  }
  const shown = new Set(sends.map((s) => s.ID));
  console.log(`\nALL ${sends.length} SENDS\n${summarize(rows.filter((r) => shown.has(r.campaign)))}`);
}

if (require.main === module)
  main().catch((err) => {
    console.error(err.statusCode ? `Mailjet ${err.statusCode}: ${err.message}` : err.message);
    process.exit(1);
  });

module.exports = { summarize };
