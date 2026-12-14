// Finds indie games launching on Steam in the next 3-10 weeks, as possible sponsors.
// Takes Steam's most-wishlisted upcoming list and looks up each game's public contact details.
// With --email it mails the list to you (TEST_EMAIL) with a spreadsheet attached. It never
// emails developers or subscribers. Contact emails are never printed with --email, because
// the workflow logs of this repo are public.
// Usage (from the repo root):
//   node email-v2/sponsor-leads.js            print the list to the terminal
//   node email-v2/sponsor-leads.js --email    email it to TEST_EMAIL
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const Mailjet = require("node-mailjet");

const EMAIL = process.argv.includes("--email");
const REPORT_TO = process.env.TEST_EMAIL || "hello@erindhoxha.dev";
const MIN_DAYS = 21;
const MAX_DAYS = 70;
const INDIE_TAG = 492;
const PAGE_SIZE = 100;
const MAX_PAGES = 30;
const EMAIL_ROWS = 30; // the spreadsheet has every game
const ADULT_DESCRIPTORS = [3, 4]; // adult-only and frequent sexual content, which we don't accept as ads
const DAY = 24 * 3600 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Steam answers 429 when asked too quickly, so wait and try again.
async function getJson(url) {
  let problem;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (res.ok) return await res.json();
      problem = `HTTP ${res.status}`;
    } catch (err) {
      problem = err.message;
    }
    if (attempt < 4) await sleep(attempt * 30000);
  }
  throw new Error(`Steam request failed (${problem}): ${url}`);
}

// Only exact dates like "Jan 13, 2027" count; "Q1 2027" or "Coming soon" give null.
function daysUntil(date) {
  if (!/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(date)) return null;
  return Math.ceil((Date.parse(`${date} UTC`) - Date.now()) / DAY);
}

async function findUpcoming() {
  const games = new Map(); // by app id: the list can shift between pages and repeat a game
  for (let page = 0; page < MAX_PAGES; page++) {
    const start = page * PAGE_SIZE;
    const data = await getJson(
      "https://store.steampowered.com/search/results/?filter=popularwishlist" +
        `&tags=${INDIE_TAG}&cc=us&l=english&start=${start}&count=${PAGE_SIZE}&infinite=1`,
    );
    const rows = data.results_html.split("<a href=").slice(1);
    if (page === 0 && rows.length === 0) throw new Error("No games in Steam's list; its page may have changed.");
    for (const row of rows) {
      const id = row.match(/data-ds-appid="(\d+)"/)?.[1];
      const date = row.match(/search_released[^>]*>\s*([^<]*?)\s*</)?.[1] ?? "";
      const days = daysUntil(date);
      if (id && days !== null && days >= MIN_DAYS && days <= MAX_DAYS) games.set(id, { id, date });
    }
    if (rows.length === 0 || start + PAGE_SIZE >= data.total_count) break;
    await sleep(2000);
  }
  return [...games.values()];
}

async function addDetails(game) {
  const data = await getJson(`https://store.steampowered.com/api/appdetails?appids=${game.id}&cc=us&l=english`);
  const info = data?.[game.id]?.data;
  if (!info) return null;
  if (info.content_descriptors?.ids?.some((id) => ADULT_DESCRIPTORS.includes(id))) return null;
  return {
    name: info.name,
    date: game.date,
    developer: (info.developers || []).join(", "),
    publisher: (info.publishers || []).join(", "),
    email: info.support_info?.email || "",
    website: (info.website || info.support_info?.url || "").replace(/&amp;/g, "&"), // Steam sends some links HTML-escaped
    steam: `https://store.steampowered.com/app/${game.id}/`,
  };
}

const COLUMNS = [
  ["Game", "name"],
  ["Release date", "date"],
  ["Developer", "developer"],
  ["Publisher", "publisher"],
  ["Contact email", "email"],
  ["Website", "website"],
  ["Steam page", "steam"],
];

// Text comes from Steam, so stop spreadsheets from running a value that looks like a formula.
function csvCell(value) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildCsv(leads) {
  const rows = [COLUMNS.map(([title]) => title), ...leads.map((lead) => COLUMNS.map(([, key]) => lead[key]))];
  return "﻿" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function buildHtml(leads) {
  const cell = "padding:8px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top";
  const rows = leads.slice(0, EMAIL_ROWS).map((lead) => {
    const site = /^https?:\/\//i.test(lead.website) ? ` &middot; <a href="${esc(lead.website)}">website</a>` : "";
    return `<tr>
<td style="${cell}"><a href="${lead.steam}">${esc(lead.name)}</a>${site}</td>
<td style="${cell};white-space:nowrap">${lead.date}</td>
<td style="${cell}">${esc(lead.developer)}</td>
<td style="${cell}">${esc(lead.email) || "-"}</td>
</tr>`;
  });
  return `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">
<p>${leads.length} indie games launch on Steam in the next 3-10 weeks. The most wishlisted come first.
${leads.length > EMAIL_ROWS ? `These are the top ${EMAIL_ROWS}; the attached spreadsheet has all of them.` : ""}</p>
<table style="border-collapse:collapse;font-size:14px">
<tr>${["Game", "Release", "Developer", "Contact"].map((h) => `<th style="${cell}">${h}</th>`).join("")}</tr>
${rows.join("\n")}
</table>
<p>Most of these are support addresses, so use a press or business email from the website if there is one.</p>
</div>`;
}

(async () => {
  const { MJ_APIKEY_PUBLIC, MJ_APIKEY_PRIVATE } = process.env;
  if (EMAIL && (!MJ_APIKEY_PUBLIC || !MJ_APIKEY_PRIVATE))
    throw new Error("MJ_APIKEY_PUBLIC / MJ_APIKEY_PRIVATE missing");

  const leads = [];
  for (const game of await findUpcoming()) {
    const lead = await addDetails(game);
    if (lead) leads.push(lead);
    await sleep(1500);
  }
  if (leads.length === 0) throw new Error("No upcoming games found; Steam's page may have changed.");

  if (!EMAIL) {
    for (const lead of leads) console.log(`${lead.date} | ${lead.name} | ${lead.email || "-"} | ${lead.website || "-"}`);
    console.log(`${leads.length} games, ${leads.filter((l) => l.email).length} with a contact email`);
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const mailjet = Mailjet.apiConnect(MJ_APIKEY_PUBLIC, MJ_APIKEY_PRIVATE);
  const result = await mailjet.post("send", { version: "v3.1" }).request({
    Messages: [
      {
        From: { Email: "hello@epicfreegamesmail.com", Name: "EFGM Sponsor leads" },
        To: [{ Email: REPORT_TO }],
        Subject: `${leads.length} possible sponsors launching soon on Steam`,
        HTMLPart: buildHtml(leads),
        TextPart: leads.map((l) => `${l.date} | ${l.name} | ${l.email || "-"} | ${l.steam}`).join("\n"),
        Attachments: [
          {
            ContentType: "text/csv",
            Filename: `sponsor-leads-${today}.csv`,
            Base64Content: Buffer.from(buildCsv(leads)).toString("base64"),
          },
        ],
        CustomCampaign: "efgm-sponsor-leads",
      },
    ],
  });
  const { Status } = result.body.Messages[0];
  if (Status !== "success") throw new Error(`Mailjet status: ${Status}`);
  console.log(`${Status}: ${leads.length} games emailed, ${leads.filter((l) => l.email).length} with a contact email`);
})().catch((err) => {
  console.error(err.statusCode ? `Mailjet ${err.statusCode}: ${err.message}` : err.message);
  process.exit(1);
});
