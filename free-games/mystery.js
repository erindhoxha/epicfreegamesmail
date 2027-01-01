// HTML for epic-mystery-games.html: Epic's holiday mystery games. Every December Epic gives
// away a new game each day for about two weeks, kept secret until it goes live. This page shows
// this year's so far (today's at the top) and every past year's, day by day, from data.json.
// build.js writes it on every run, so during the event a new day's game appears once the daily
// build has seen it in Epic's feed.
const { row, esc, dateRange, STYLE, SITE } = require("./page");
const { gamePages } = require("./data");

const URL = `${SITE}/epic-mystery-games`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// A holiday giveaway: free for a day or so (the usual giveaway runs a week), starting between
// Dec 15 and Jan 5. Returns the December's year it belongs to, or null.
function season(g) {
  if (!g.free_until) return null;
  const from = new Date(g.free_from);
  const hours = (new Date(g.free_until) - from) / 36e5;
  if (hours > 36) return null;
  const y = from.getUTCFullYear();
  const m = from.getUTCMonth();
  const d = from.getUTCDate();
  if (m === 11 && d >= 15) return y;
  if (m === 0 && d <= 5) return y - 1;
  return null;
}

const dayLabel = (iso) => {
  const d = new Date(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
};

// Games of one season, grouped by the day they went live, oldest first.
function days(list) {
  const byDay = new Map();
  for (const g of [...list].sort((a, b) => a.free_from.localeCompare(b.free_from) || a.title.localeCompare(b.title))) {
    const key = g.free_from.slice(0, 10);
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push(g);
  }
  return [...byDay.values()];
}

function seasonSection(year, list, now, open, pages) {
  const groups = days(list);
  const items = groups
    .map((games, i) =>
      games
        .map((g) => row(g, now, pages).replace(`<span class="sub">`, `<span class="sub">Day ${i + 1} · `))
        .join(""),
    )
    .join("");
  return `
        <details class="month" id="mystery-games-${year}"${open ? " open" : ""}>
          <summary>
            <span>Mystery games ${year}</span>
            <span class="count">${groups.length} days · ${list.length} ${list.length === 1 ? "game" : "games"}</span>
          </summary>
          <ul>${items}
          </ul>
        </details>`;
}

function render(games, now) {
  const pages = gamePages(games);
  const seasons = new Map();
  for (const g of games) {
    const y = season(g);
    if (y === null) continue;
    if (!seasons.has(y)) seasons.set(y, []);
    seasons.get(y).push(g);
  }
  const years = [...seasons.keys()].sort((a, b) => b - a);
  // This season: from December until the event is over in January.
  const thisSeason = now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
  const current = seasons.get(thisSeason) || [];
  const last = years.find((y) => y < thisSeason);
  const lastStart = last ? dayLabel(days(seasons.get(last))[0][0].free_from) : "";
  const today = current.filter((g) => new Date(g.free_from) <= now && new Date(g.free_until) > now);
  const past = years.filter((y) => y !== thisSeason);
  const total = past.reduce((n, y) => n + seasons.get(y).length, 0);

  const nowBlock = current.length
    ? `
      <h2>Epic mystery games ${thisSeason}</h2>
      <p>${today.length ? "Today's free game is at the top. Claim it before it ends; it stays in your library for good." : "No mystery game is live at the moment. The next one unlocks at 11 AM Eastern (4 PM UK)."}</p>
      <ul class="month">${[...today, ...days(current).flat().reverse().filter((g) => !today.includes(g))].map((g) => row(g, now, pages)).join("")}
      </ul>`
    : `
      <h2>Epic mystery games ${thisSeason}</h2>
      <p>This year's mystery games haven't started yet.${lastStart ? ` Last year the first one unlocked on ${lastStart}.` : ""} When they start, each day's game will appear here once it's live.</p>`;

  const title = `Epic Mystery Games ${thisSeason}: Today's Free Game and Every Past Holiday Giveaway`;
  const description = `Epic's holiday mystery games: a new free game every day for about two weeks in December. Today's game, and all ${total} from ${past[past.length - 1]}–${past[0]}, day by day.`;

  const faq = [
    [
      "What are Epic's mystery games?",
      "Every December the Epic Games Store gives away a different free game each day for about two weeks during its holiday sale. Each one is kept secret until it goes live, so it's shown as a mystery game until then.",
    ],
    [
      "What time does the Epic mystery game unlock?",
      "At 11 AM Eastern (4 PM UK, 5 PM CET), and each one is free for 24 hours, until the next one unlocks.",
    ],
    [
      "Do I keep the mystery games?",
      "Yes. Claim it on the Epic Games Store while it's free and it stays in your library for good.",
    ],
  ];

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": URL,
        url: URL,
        name: title,
        description,
        inLanguage: "en",
        isPartOf: { "@id": `${SITE}/#website` },
        breadcrumb: { "@id": `${URL}#breadcrumb` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${URL}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: "Free games", item: `${SITE}/free-games` },
          { "@type": "ListItem", position: 3, name: "Mystery games", item: URL },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${URL}#faq`,
        mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
      },
    ],
  };

  return `<!DOCTYPE html>
<!-- Generated by free-games/build.js and free-games/mystery.js. Edit those, not this file. -->
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${SITE}/img/og-image.jpg?v=2" />
    <meta property="og:url" content="${URL}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Epic Free Games Mail" />
    <link rel="canonical" href="${URL}" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png" />
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <meta name="theme-color" content="#0E1424" />
    <meta name="robots" content="index, follow" />
    <link href="./styles/nav.css" rel="stylesheet" />
    ${STYLE}
    <style>
      h2 { margin: 32px 0 8px; color: var(--ink); font-size: 22px; line-height: 1.3; }
      h3 { margin: 20px 0 4px; color: var(--ink); font-size: 16px; }
      main > p { margin: 0 0 8px; }
      ul.month { margin-top: 16px; overflow: hidden; border: 1px solid var(--line); border-radius: 12px; background: var(--raised); }
    </style>
    <script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>
  </head>
  <body>
    <nav class="site-nav" aria-label="Main">
      <div class="site-nav-inner">
        <a class="site-nav-brand" href="/" aria-label="Epic Free Games Mail home"><img src="/favicon.svg" alt="" /><span>Epic Free Games Mail</span></a>
        <div class="site-nav-links">
          <a href="/free-games">All free games</a>
          <a href="/advertise">Advertise</a>
          <a class="site-nav-cta" href="/#subscribe">Subscribe</a>
        </div>
      </div>
    </nav>
    <main>
      <h1>Epic mystery games</h1>
      <p class="lead">
        Every December the Epic Games Store gives away a new free game each day for about two weeks, kept secret
        until it unlocks at 11 AM Eastern (4 PM UK, 5 PM CET). Each one is free for 24 hours.
      </p>
${nowBlock}

      <h2>Every past mystery game</h2>
      <p>All ${total} holiday giveaways since ${past[past.length - 1]}, day by day.</p>
${past.map((y, i) => seasonSection(y, seasons.get(y), now, i === 0, pages)).join("")}

      <h2>Questions</h2>${faq.map(([q, a]) => `
      <h3>${esc(q)}</h3>
      <p>${esc(a)}</p>`).join("")}

      <div class="signup">
        <p><strong>Never miss a free Epic game</strong></p>
        <p>Epic Free Games Mail emails you the new free games every Thursday, all year round.</p>
        <a href="/">Sign up for free &rarr;</a>
      </div>
      <footer>
        <a href="/free-games">Every free Epic game since 2018</a> ·
        Free games on Epic, Steam and GOG in one list: <a href="https://freegamesmail.com/free-games">Free PC games right now</a>.
        Images from Steam and the Epic Games Store. Not affiliated with Epic Games or Valve.
        <a href="/privacy-policy">Privacy Policy</a>
      </footer>
    </main>
  </body>
</html>
`;
}

module.exports = { render, season };
