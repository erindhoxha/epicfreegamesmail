// Reads the newsletters' sends and clicks from Mailjet, for the dashboard. Only reads.
export const NEWSLETTERS = { 10422731: "Epic", 10597921: "Steam", 10608265: "GOG" }; // Mailjet list ids
const DAY = 24 * 3600 * 1000;
const DAYS_BACK = 90;
const FRESH_DAYS = 7; // a send's numbers barely change after this
const PER_RUN = 15; // a free Worker may make 50 requests a run, and each send takes two

async function get(env, resource, query) {
  const res = await fetch(`https://api.mailjet.com/v3/REST/${resource}?${new URLSearchParams(query)}`, {
    headers: { Authorization: `Basic ${btoa(`${env.MJ_APIKEY_PUBLIC}:${env.MJ_APIKEY_PRIVATE}`)}` },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Mailjet answered HTTP ${res.status} for ${resource}`);
  return (await res.json()).Data;
}

// Total clicks on each sponsor's link, by its tag. The same link can be in the email twice (image and button).
export function sponsorClicks(links) {
  const sums = {};
  for (const l of links) {
    const tag = /[?&]utm_campaign=(sponsor-[a-z0-9-]+)/.exec(l.URL)?.[1];
    if (tag) sums[tag] = (sums[tag] || 0) + (l.ClickedEventsCount || 0);
  }
  return sums;
}

// Which sends to read now: recent ones again, then any not saved yet, newest first.
export function due(campaigns, saved, now = Date.now()) {
  const sends = campaigns.filter((c) => NEWSLETTERS[c.ListID] && Date.parse(c.SendStartAt) <= now);
  const recent = sends.filter((c) => now - Date.parse(c.SendStartAt) < FRESH_DAYS * DAY);
  return [...recent, ...sends.filter((c) => !recent.includes(c) && !saved.has(c.ID))].slice(0, PER_RUN);
}

export async function readSends(env, saved) {
  const from = Math.floor((Date.now() - DAYS_BACK * DAY) / 1000);
  // Test copies and welcome emails are campaigns too, but have no list.
  const campaigns = await get(env, "campaign", { FromTS: from, Sort: "ID DESC", Limit: 1000 });
  return Promise.all(
    due(campaigns, saved).map(async (c) => {
      const [[totals = {}], links] = await Promise.all([
        get(env, "statcounters", { SourceId: c.ID, CounterSource: "Campaign", CounterTiming: "Message", CounterResolution: "Lifetime" }),
        get(env, "statistics/link-click", { CampaignId: c.ID, Limit: 100 }),
      ]);
      return {
        campaign: c.ID,
        list: c.ListID,
        date: c.SendStartAt,
        subject: c.Subject,
        sent: totals.MessageSentCount || 0,
        opened: totals.MessageOpenedCount || 0,
        readers: totals.MessageClickedCount || 0,
        sponsors: sponsorClicks(links),
      };
    }),
  );
}
