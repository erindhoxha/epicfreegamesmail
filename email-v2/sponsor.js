// Paid sponsor spots for the weekly email. One sponsored card per email, shown below
// the games and labelled "Sponsored".
//
// To book a sponsor, add an entry with the Thursday it should go out (sendDate, YYYY-MM-DD).
// It shows up in previews, tests and drafts made during the 7 days up to and including that
// date, and drops out on its own after it. With no entry for the week, the email has no ad.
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
const SPONSORS = [];

const DAY_MS = 24 * 60 * 60 * 1000;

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

// The sponsor for the send on or within 7 days after `now`, or null.
function sponsorFor(now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const entry = SPONSORS.find((s) => {
    const send = Date.parse(`${s.sendDate}T00:00:00Z`);
    return send >= today && send < today + 7 * DAY_MS;
  });
  if (!entry) return null;
  for (const field of ["sendDate", "title", "url"]) {
    if (!entry[field]) throw new Error(`Sponsor for ${entry.sendDate || "?"} is missing "${field}"`);
  }
  return { ...entry, url: withUtm(entry.url, entry) };
}

module.exports = { sponsorFor, SPONSORS };
