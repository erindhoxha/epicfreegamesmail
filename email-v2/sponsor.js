// Paid sponsor spots for the weekly email. One sponsored card per email, shown below
// the free games, before any that are coming later, and labelled "Sponsored".
//
// To book a sponsor, add an entry with the Thursday it should go out (sendDate, YYYY-MM-DD).
// It's only in emails made on that day (New York time, like the drafts), so it doesn't also run in
// the daily holiday emails before it. With no entry for the day, the email has no ad.
// To see it earlier in a preview or test: SPONSOR_DATE=2026-12-17 node email-v2/preview.js
//
// Example:
//   {
//     sendDate: "2026-12-17",
//     name: "Starfall Studio",           // who paid; used in the tracking tag
//     title: "Starfall Tactics",         // card heading, keep it under ~60 characters
//     description: "A turn-based space strategy game. Free demo out now on Steam.",
//     image: "https://example.com/banner.jpg", // 1104x620 or similar (shown 552px wide)
//     url: "https://store.steampowered.com/app/000000/",
//     cta: "Wishlist on Steam",          // button text, optional (default "Learn more")
//   },
const SPONSORS = [
  {
    sendDate: "2026-12-24",
    name: "Valor MMO",
    title: "Valor MMO — Face the Ice Colossus",
    description:
      "Team up to fight the Ice Colossus, race boats or build a home in a shared medieval world. Play the free pre-alpha on Windows and Linux.",
    image: "https://epicfreegamesmail.com/img/sponsors/valor-mmo.jpg",
    url: "https://www.valormmo.com/?utm_content=epic-free-games-mail#download",
    cta: "Play the free pre-alpha",
  },
  // A second, free run for the same sponsor.
  {
    sendDate: "2026-12-25",
    name: "Valor MMO",
    title: "Valor MMO — Face the Ice Colossus",
    description:
      "Team up to fight the Ice Colossus, race boats or build a home in a shared medieval world. Play the free pre-alpha on Windows and Linux.",
    image: "https://epicfreegamesmail.com/img/sponsors/valor-mmo.jpg",
    url: "https://www.valormmo.com/?utm_content=epic-free-games-mail#download",
    cta: "Play the free pre-alpha",
  },
];

const dayInNewYork = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

// "Starfall Studio" -> "starfall-studio", for the utm_campaign tag.
const slug = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Adds utm tags so the sponsor's clicks can be told apart from the games' clicks
// (in Mailjet's link stats and in the sponsor's own analytics).
function withUtm(url, sponsor) {
  const u = new URL(url);
  u.searchParams.set("utm_source", "epicfreegamesmail");
  u.searchParams.set("utm_medium", "email");
  u.searchParams.set("utm_campaign", `sponsor-${slug(sponsor.name || sponsor.title)}-${sponsor.sendDate}`);
  return u.toString();
}

// The sponsor booked for the day of `now`, or null.
function sponsorFor(now = new Date()) {
  const day = process.env.SPONSOR_DATE || dayInNewYork(now);
  const entry = SPONSORS.find((s) => s.sendDate === day);
  if (!entry) return null;
  for (const field of ["sendDate", "title", "url"]) {
    if (!entry[field]) throw new Error(`Sponsor for ${entry.sendDate || "?"} is missing "${field}"`);
  }
  return { ...entry, url: withUtm(entry.url, entry) };
}

module.exports = { sponsorFor, SPONSORS };
