// Counts newsletter clicks by country, a Cloudflare Worker. Mailjet calls it after someone clicks a
// link, so it can't affect the emails or their links: if it's down, clicks just aren't counted.
//   POST /mailjet/KEY   Mailjet's click events
//   GET  /totals/KEY    the totals, for email-v2/click-countries.js
//   GET  /admin         the dashboard, behind a password. Mailjet's numbers in it are read every hour.
//                       /admin/epic, /admin/steam and /admin/gog show one newsletter
// It keeps only totals per email and country. The email and IP addresses in Mailjet's events are
// never stored or logged. It counts the Epic, Steam and GOG newsletters, which share a Mailjet account,
// and skips links that aren't in them, such as signup confirmations (isOurs). Setup is in README.md.
import { NEWSLETTERS, readSends } from "./mailjet.mjs";
import { clickPage } from "./page.mjs";

const MAX_BODY = 1024 * 1024;

const parse = (url) => {
  try {
    return new URL(url);
  } catch {
    return null;
  }
};

const hostIs = (url, domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`);

const SITES = ["epicfreegamesmail.com", "steamfreegamesmail.com", "gogfreegamesmail.com"];
const LINKED = ["epicgames.com", "steampowered.com", "gog.com", "gamerpower.com", "buymeacoffee.com"];
const SOURCES = ["epicfreegamesmail", "steamfreegamesmail", "gogfreegamesmail"];

// Sponsor links are tagged by withUtm in each newsletter's sponsor.js.
const sponsorTag = (url) => {
  const tag = url.searchParams.get("utm_campaign") || "";
  return SOURCES.includes(url.searchParams.get("utm_source")) && /^sponsor-[a-z0-9-]{1,100}$/.test(tag) ? tag : "";
};

const isOurs = (url) =>
  LINKED.some((domain) => hostIs(url, domain)) ||
  (SITES.some((domain) => hostIs(url, domain)) && !url.pathname.startsWith("/confirm")) ||
  sponsorTag(url) !== "";

// [{ campaign, sponsor, country, clicks }], with the same kind of click added together.
export function tally(events) {
  const totals = new Map();
  for (const e of events) {
    const url = e?.event === "click" ? parse(e.url) : null;
    const campaign = Number(e?.mj_campaign_id);
    if (!url || !isOurs(url) || !Number.isSafeInteger(campaign) || campaign <= 0) continue;
    const country = /^[A-Z]{2}$/.test(e.geo) ? e.geo : "??";
    const sponsor = sponsorTag(url);
    const key = `${campaign}|${sponsor}|${country}`;
    const row = totals.get(key) || { campaign, sponsor, country, clicks: 0 };
    row.clicks++;
    totals.set(key, row);
  }
  return [...totals.values()];
}

const ADD = `INSERT INTO clicks (campaign, sponsor, country, clicks) VALUES (?, ?, ?, ?)
  ON CONFLICT (campaign, sponsor, country) DO UPDATE SET clicks = clicks + excluded.clicks`;

const digest = async (text) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));

// Compares every byte, so the time it takes says nothing about the password.
async function signedIn(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const expected = await digest(`Basic ${btoa(`admin:${env.ADMIN_PASSWORD}`)}`);
  const given = await digest(request.headers.get("Authorization") || "");
  return expected.reduce((diff, byte, i) => diff | (byte ^ given[i]), 0) === 0;
}

const PRIVATE = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'",
};

async function dashboard(env, only) {
  const [sends, clicks, updated] = await env.DB.batch([
    env.DB.prepare("SELECT data FROM sends ORDER BY campaign DESC"),
    env.DB.prepare("SELECT campaign, sponsor, country, clicks FROM clicks"),
    env.DB.prepare("SELECT at FROM updated"),
  ]);
  const all = sends.results.map((r) => JSON.parse(r.data));
  const newsletters = Object.entries(NEWSLETTERS).map(([list, name]) => ({
    name,
    sends: all
      .filter((s) => s.list === Number(list))
      .map((s) => ({ ...s, rows: clicks.results.filter((c) => c.campaign === s.campaign) })),
  }));
  return clickPage(newsletters, updated.results[0]?.at || null, only);
}

async function refresh(env) {
  const { results } = await env.DB.prepare("SELECT campaign FROM sends").all();
  const sends = await readSends(env, new Set(results.map((r) => r.campaign)));
  await env.DB.batch([
    ...sends.map((s) => env.DB.prepare("INSERT OR REPLACE INTO sends (campaign, data) VALUES (?, ?)").bind(s.campaign, JSON.stringify(s))),
    env.DB.prepare("INSERT OR REPLACE INTO updated (id, at) VALUES (1, ?)").bind(new Date().toISOString()),
  ]);
}

export default {
  // Every hour (wrangler.toml). If Mailjet is down, the dashboard keeps the last numbers and their time.
  async scheduled(event, env) {
    await refresh(env);
  },

  async fetch(request, env) {
    const [, route, key, extra] = new URL(request.url).pathname.split("/");
    if (route === "admin" && extra === undefined && request.method === "GET") {
      if (!(await signedIn(request, env)))
        return new Response("Password needed", { status: 401, headers: { ...PRIVATE, "WWW-Authenticate": 'Basic realm="Newsletter clicks", charset="UTF-8"' } });
      const only = key ? Object.values(NEWSLETTERS).find((name) => name.toLowerCase() === key) : null;
      if (only === undefined) return new Response("Not found", { status: 404, headers: PRIVATE });
      return new Response(await dashboard(env, only), { headers: { ...PRIVATE, "Content-Type": "text/html; charset=utf-8" } });
    }
    if (!env.CLICKS_KEY || key !== env.CLICKS_KEY || extra !== undefined) return new Response("Not found", { status: 404 });

    if (route === "totals" && request.method === "GET") {
      const { results } = await env.DB.prepare("SELECT campaign, sponsor, country, clicks FROM clicks").all();
      return Response.json(results, { headers: { "Cache-Control": "no-store" } });
    }

    if (route === "mailjet" && request.method === "POST") {
      // Mailjet resends anything that isn't answered with a 200, so unreadable events get one too.
      let events;
      try {
        const body = await request.text();
        events = body.length > MAX_BODY ? [] : [JSON.parse(body)].flat();
      } catch {
        events = [];
      }
      const rows = tally(events);
      // A batch is saved whole or not at all, so a resend after an error doesn't count twice.
      if (rows.length) await env.DB.batch(rows.map((r) => env.DB.prepare(ADD).bind(r.campaign, r.sponsor, r.country, r.clicks)));
      return new Response("OK");
    }

    return new Response("Not found", { status: 404 });
  },
};
