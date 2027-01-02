// HTML for epic-mystery-games.html: Epic's holiday mystery games. Every December Epic gives
// away a new game each day for about two weeks, kept secret until it goes live. This page shows
// this year's so far (today's at the top) and every past year's, day by day, from data.json.
// build.js writes it on every run, so during the event a new day's game appears once the daily
// build has seen it in Epic's feed.
const { row, esc, dateRange, alternates, languageLinks, STYLE, SITE } = require("./page");
const i18n = require("./i18n");
const { M } = require("./mystery-i18n");
const { gamePages } = require("./data");

const PATH = "/epic-mystery-games";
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

function seasonSection(year, list, now, open, pages, lang = "en") {
  const m = M[lang];
  const groups = days(list);
  const items = groups
    .map((games, i) =>
      games
        .map((g) => row(g, now, pages, lang).replace(`<span class="sub">`, `<span class="sub">${esc(m.day(i + 1))} · `))
        .join(""),
    )
    .join("");
  return `
        <details class="month" id="mystery-games-${year}"${open ? " open" : ""}>
          <summary>
            <span>${esc(m.season(year))}</span>
            <span class="count">${esc(m.days(groups.length))} · ${esc(i18n.LANGS[lang].games(list.length))}</span>
          </summary>
          <ul>${items}
          </ul>
        </details>`;
}

// In English or another language (mystery-i18n.js), at /<prefix>/epic-mystery-games.
function render(games, now, lang = "en") {
  const t = i18n.LANGS[lang];
  const m = M[lang];
  const URL = `${SITE}${t.prefix}${PATH}`;
  // "Dec 19" in English, "19 de diciembre" and so on in the others.
  const dayOf = (iso) => (lang === "en" ? dayLabel(iso) : new Date(iso).toLocaleDateString(t.locale, { month: "long", day: "numeric", timeZone: "UTC" }));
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
  const lastStart = last ? dayOf(days(seasons.get(last))[0][0].free_from) : "";
  const today = current.filter((g) => new Date(g.free_from) <= now && new Date(g.free_until) > now);
  const past = years.filter((y) => y !== thisSeason);
  const total = past.reduce((n, y) => n + seasons.get(y).length, 0);

  const nowBlock = current.length
    ? `
      <h2>${esc(m.nowTitle(thisSeason))}</h2>
      <p>${esc(today.length ? m.today : m.none)}</p>
      <ul class="month">${[...today, ...days(current).flat().reverse().filter((g) => !today.includes(g))].map((g) => row(g, now, pages, lang)).join("")}
      </ul>`
    : `
      <h2>${esc(m.nowTitle(thisSeason))}</h2>
      <p>${esc(m.notStarted(lastStart))}</p>`;

  const title = m.title(thisSeason);
  const description = m.description(total, past[past.length - 1], past[0]);
  const faq = m.faq;

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": URL,
        url: URL,
        name: title,
        description,
        inLanguage: t.hreflang,
        isPartOf: { "@id": `${SITE}/#website` },
        breadcrumb: { "@id": `${URL}#breadcrumb` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${URL}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t.home, item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: t.freeGames, item: `${SITE}${t.prefix}/free-games` },
          { "@type": "ListItem", position: 3, name: m.crumb, item: URL },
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
<html lang="${t.hreflang}"${t.dir === "rtl" ? ' dir="rtl"' : ""}>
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
    <meta property="og:locale" content="${t.og}" />
    <link rel="canonical" href="${URL}" />
    ${alternates(PATH)}
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png" />
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <meta name="theme-color" content="#0E1424" />
    <meta name="robots" content="index, follow" />
    <link href="/styles/nav.css" rel="stylesheet" />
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
        <a class="site-nav-brand" href="${t.prefix}/" aria-label="Epic Free Games Mail home"><svg viewBox="0 0 512 512" width="24" height="24" aria-hidden="true" focusable="false"><rect width="512" height="512" fill="#0E1424"/><path fill="#F1F4F8" d="M146 112h224v64H230v48h120v64H230v48h140v64H146z"/></svg><span>Epic Free Games Mail</span></a>
        <div class="site-nav-links">
          <a href="${t.prefix}/free-games">${esc(t.navAll)}</a>
          <a class="site-nav-advertise" href="${t.prefix}/advertise">${esc(t.navAdvertise)}</a>
          <a class="site-nav-cta" href="${t.prefix}/#subscribe">${esc(t.navSubscribe)}</a>
          ${i18n.switcher(PATH, lang)}
        </div>
      </div>
    </nav>
    <main>
      <h1>${esc(m.h1)}</h1>
      <p class="lead">${esc(m.lead)}</p>
${nowBlock}

      <h2>${esc(m.pastTitle)}</h2>
      <p>${esc(m.pastLead(total, past[past.length - 1]))}</p>
${past.map((y, i) => seasonSection(y, seasons.get(y), now, i === 0, pages, lang)).join("")}

      <h2>${esc(m.questions)}</h2>${faq.map(([q, a]) => `
      <h3>${esc(q)}</h3>
      <p>${esc(a)}</p>`).join("")}

      <div class="signup">
        <p><strong>${esc(m.signupTitle)}</strong></p>
        <p>${esc(m.signupText)}</p>
        <a href="${t.prefix}/#subscribe">${esc(t.signupLink)} ${t.dir === "rtl" ? "&larr;" : "&rarr;"}</a>
      </div>
      <footer>
        <a href="${t.prefix}/free-games">${esc(m.footerAll)}</a> ·
        ${esc(t.footerLead)} <a href="https://freegamesmail.com${t.prefix}/free-games">${esc(t.footerLink)}</a>.
        ${esc(t.credits)}
        <a href="${t.prefix}/privacy-policy">${esc(t.privacy)}</a>${languageLinks(PATH, lang)}
        <p class="sites" style="margin-top: 8px">${i18n.otherSites("https://epicfreegamesmail.com", lang)}</p>
      </footer>
    </main>
  </body>
</html>
`;
}

module.exports = { render, season };
