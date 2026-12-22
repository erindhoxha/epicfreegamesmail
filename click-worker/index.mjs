// Counts newsletter clicks by country, a Cloudflare Worker. Mailjet calls it after someone clicks a
// link, so it can't affect the emails or their links: if it's down, clicks just aren't counted.
//   POST /mailjet/KEY   Mailjet's click events
//   GET  /totals/KEY    the totals, for email-v2/click-countries.js
// It keeps only totals per email and country. The email and IP addresses in Mailjet's events are
// never stored or logged. It counts the Epic, Steam and GOG newsletters, which share a Mailjet account,
// and skips links that aren't in them, such as signup confirmations (isOurs). Setup is in README.md.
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

export default {
  async fetch(request, env) {
    const [, route, key, extra] = new URL(request.url).pathname.split("/");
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
