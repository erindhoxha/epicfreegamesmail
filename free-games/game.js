// HTML for game/<slug>.html: one page for each game Epic gave away more than once (gamePages in
// data.js), for people searching "is <game> free on Epic". It answers that first, then lists every
// time the game was free, from data.json, and what the game is (game-info.js). build.js writes
// them on every run, so a new giveaway of the game shows up on its page the day it's added.
const { esc, dateRange, money, resized, STYLE, SITE, yearPath } = require("./page");

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

// "Alien: Isolation", without the ® and ™ some store titles carry.
const clean = (title) => title.replace(/[®™]/g, "").replace(/\s+/g, " ").trim();

const longDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

const times = (n) => (n === 2 ? "twice" : `${n} times`);

function length(g) {
  if (!g.free_until) return "";
  const days = Math.max(1, Math.round((new Date(g.free_until) - new Date(g.free_from)) / 864e5));
  return days === 1 ? "1 day" : `${days} days`;
}

// The longest wait between two giveaways, in whole months ("" if under a month).
function longestGap(giveaways) {
  let longest = 0;
  for (let i = 1; i < giveaways.length; i++) {
    longest = Math.max(longest, new Date(giveaways[i - 1].free_from) - new Date(giveaways[i].free_until || giveaways[i].free_from));
  }
  const months = Math.floor(longest / (30.44 * 864e5));
  if (months >= 24) return `over ${Math.floor(months / 12)} years`;
  return months >= 1 ? `${months} ${months === 1 ? "month" : "months"}` : "";
}

// The answer to "is it free on Epic?" now. A page only changes when the list does, so a "yes"
// also carries what to say once that giveaway is over (the script at the bottom swaps it in).
function answer(page, now) {
  const name = esc(clean(page.title));
  const [latest] = page.giveaways;
  const past = page.giveaways.filter((g) => new Date(g.free_from) <= now);
  const notNow = (list) =>
    `<strong>Not right now.</strong> Epic has given ${name} away for free ${times(list.length)}, most recently ${esc(dateRange(list[0]))}.`;
  if (new Date(latest.free_from) > now)
    return `<p class="answer"><strong>Not yet, but it will be.</strong> Epic is giving ${name} away for free, ${esc(dateRange(latest))}. Claim it then and it's yours to keep.</p>`;
  if (!latest.free_until || new Date(latest.free_until) > now)
    return `<p class="answer" data-until="${latest.free_until || ""}"><strong>Yes, it's free right now</strong>${latest.free_until ? `, until ${esc(longDate(latest.free_until))}` : ""}. Claim it on the Epic Games Store and it's yours to keep. This is the ${ordinal(page.giveaways.length)} time Epic has given it away.</p>
      <p class="answer" data-after hidden>${notNow(past)}</p>`;
  return `<p class="answer">${notNow(past)}</p>`;
}

const ordinal = (n) => {
  const words = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
  return words[n] || `${n}th`;
};

// One giveaway: its dates, how long it lasted, and a link to that month on its year's list.
function giveawayRow(g, linkYears) {
  const from = new Date(g.free_from);
  const y = from.getUTCFullYear();
  const when = esc(dateRange(g));
  const label = linkYears.includes(y) ? `<a href="${yearPath(y)}#${MONTHS[from.getUTCMonth()]}-${y}">${when}</a>` : when;
  const details = [length(g), money(g) && `normally ${money(g)}`].filter(Boolean).join(" · ");
  return `
          <li><span class="name">${label}</span>${details ? `<span class="sub">${esc(details)}</span>` : ""}</li>`;
}

function structuredData(page, url, title, description, storeUrl, about) {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": url,
        url,
        name: title,
        description,
        inLanguage: "en",
        isPartOf: { "@id": `${SITE}/#website` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        about: {
          "@type": "VideoGame",
          name: clean(page.title),
          ...(storeUrl ? { url: storeUrl } : {}),
          ...(about?.description ? { description: about.description } : {}),
          ...(about?.developer ? { author: { "@type": "Organization", name: about.developer } } : {}),
          ...(about?.publisher ? { publisher: { "@type": "Organization", name: about.publisher } } : {}),
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: "Free games", item: `${SITE}/free-games` },
          { "@type": "ListItem", position: 3, name: clean(page.title), item: url },
        ],
      },
    ],
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

const GAME_STYLE = `<style>
      .answer { margin: 0 0 12px; color: var(--ink); font-size: 18px; }
      .answer strong { color: #fff; }
      .hero { display: block; width: 100%; aspect-ratio: 460 / 215; margin: 20px 0 12px; border-radius: 10px; background: var(--raised); object-fit: cover; }
      .store { display: inline-flex; gap: 8px; margin-top: 4px; font-weight: 600; }
      h2 { margin: 36px 0 12px; color: var(--ink); font-size: 20px; }
      .dates { overflow: hidden; border: 1px solid var(--line); border-radius: 12px; background: var(--raised); }
      .dates li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; padding: 12px 16px; }
      .dates li + li { border-top: 1px solid rgba(255, 255, 255, 0.06); }
      .dates a { color: var(--ink); text-decoration: none; }
      .dates a:hover { color: var(--link); text-decoration: underline; }
      .about { margin: 0 0 6px; }
      .by { margin: 0 0 16px; color: var(--muted); font-size: 14px; }
      /* Other repeat games: a card each, with the game's picture. */
      .others { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 12px; }
      .card { display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--line); border-radius: 10px; background: var(--raised);
              color: inherit; text-decoration: none; transition: border-color 0.15s, background-color 0.15s; }
      .card:hover { border-color: var(--link); background: var(--hover); }
      .card:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
      .card .pic { position: relative; display: flex; align-items: center; justify-content: center; aspect-ratio: 460 / 215; background: var(--hover); color: var(--muted); font-size: 24px; font-weight: 700; }
      .card .pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .card .body { display: flex; flex: 1; flex-direction: column; gap: 4px; padding: 12px 14px 14px; }
      .card .title { color: var(--ink); font-weight: 600; line-height: 1.3; }
      .card:hover .title { color: var(--link); }
      .card .blurb { display: -webkit-box; overflow: hidden; color: var(--text); font-size: 14px; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
      .card .when { margin-top: auto; padding-top: 6px; color: var(--muted); font-size: 13px; }
    </style>`;

// How many other repeat games each page shows: 6 fills the grid on phones (2 across) and
// wider screens (3 across).
const OTHERS = 6;

const monthYear = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

// One of the other repeat games: its picture, name, the start of its description, and when it was free.
function card(p, info, now) {
  const name = clean(p.title);
  const image = p.giveaways.find((g) => g.image)?.image;
  const letter = esc((name.match(/[A-Za-z0-9]/) || ["?"])[0].toUpperCase());
  const past = p.giveaways.filter((g) => new Date(g.free_from) <= now);
  const blurb = info[p.slug]?.description;
  return `
        <a class="card" href="${p.path}">
          <span class="pic" aria-hidden="true">${letter}${image ? `<img src="${esc(resized(image, 480))}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ""}</span>
          <span class="body">
            <span class="title">${esc(name)}</span>${blurb ? `
            <span class="blurb">${esc(blurb)}</span>` : ""}
            <span class="when">Free ${times(p.giveaways.length)}${past.length ? ` · last ${esc(monthYear(past[0].free_from))}` : ""}</span>
          </span>
        </a>`;
}

function render(page, pages, now, linkYears, info = {}) {
  const name = clean(page.title);
  const n = page.giveaways.length;
  const url = `${SITE}${page.path}`;
  const store = page.giveaways.find((g) => g.url && !/\/home$/.test(g.url))?.url || "";
  const image = page.giveaways.find((g) => g.image)?.image || "";
  const price = page.giveaways.find((g) => g.original_price);
  const gap = longestGap(page.giveaways);
  const about = info[page.slug]?.description ? info[page.slug] : null;
  const by = about
    ? [
        about.developer && `By ${about.developer}`,
        about.publisher && about.publisher !== about.developer && `published by ${about.publisher}`,
      ].filter(Boolean).join(", ")
    : "";
  const from = about?.source === "steam" ? "Steam" : "the Epic Games Store";

  const title = `Is ${name} Free on Epic Games? All ${n} Giveaway Dates`;
  const description = `${name} has been free on the Epic Games Store ${times(n)}: ${page.giveaways
    .slice(0, 3)
    .map(dateRange)
    .join("; ")}${n > 3 ? " and more" : ""}. Whether it's free now, and every date Epic gave it away.`;

  // The games after this one, newest giveaway first (wrapping round), so each page links to
  // different ones and together they link to every game page.
  const byNewest = [...pages.values()].sort((a, b) => b.giveaways[0].free_from.localeCompare(a.giveaways[0].free_from) || a.slug.localeCompare(b.slug));
  const at = byNewest.indexOf(page);
  const others = [...byNewest.slice(at + 1), ...byNewest.slice(0, at)].slice(0, OTHERS);

  return `<!DOCTYPE html>
<!-- Generated by free-games/build.js and free-games/game.js. Edit those, not this file. -->
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${esc(image ? resized(image, 1200) : `${SITE}/img/og-image.jpg?v=2`)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Epic Free Games Mail" />
    <link rel="canonical" href="${url}" />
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
    ${GAME_STYLE}
    ${structuredData(page, url, title, description, store, about)}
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
      <h1>Is ${esc(name)} free on Epic Games?</h1>
      ${answer(page, now)}
      ${image ? `<img class="hero" src="${esc(resized(image, 640))}" alt="${esc(name)}" decoding="async" onerror="this.remove()">` : ""}
      ${about ? `<p class="about">${esc(about.description)}</p>
      <p class="by">${by ? `${esc(by.replace(/\.$/, ""))}. ` : ""}Description from ${from}.</p>` : ""}
      ${price ? `<p>Normally ${esc(money(price))} on the Epic Games Store.</p>` : ""}
      ${store ? `<a class="store" href="${esc(store)}" target="_blank" rel="noopener">See ${esc(name)} on the Epic Games Store <span aria-hidden="true">&rarr;</span></a>` : ""}

      <h2>Every time ${esc(name)} was free on Epic</h2>
      <ul class="dates">${page.giveaways.map((g) => giveawayRow(g, linkYears)).join("")}
      </ul>

      <h2>Will it be free again?</h2>
      <p>Epic doesn't say which games it will give away again, or when. It has given ${esc(name)} away ${times(n)}${gap ? `, and the longest wait between two of those was ${gap}` : ""}. Each week's free games go live on Thursday at 11 AM Eastern, and the next week's are shown at the same time, so you get about a week's notice.</p>

      <div class="signup">
        <p><strong>Want to know when it's free again?</strong></p>
        <p>Epic Free Games Mail emails you every Thursday with that week's free games, so you won't miss it.</p>
        <a href="/#subscribe">Sign up for free &rarr;</a>
      </div>

      <h2>Other games Epic gave away more than once</h2>
      <div class="others">${others.map((p) => card(p, info, now)).join("")}
      </div>
      <p class="also"><a href="/free-games">See every free game since 2018</a></p>

      <footer>
        Dates and images from the Epic Games Store, some descriptions from Steam. Not affiliated with Epic Games or Valve.
        <a href="/privacy-policy">Privacy Policy</a>
      </footer>
    </main>
    <script>
      // The page is rebuilt when the list changes, not the moment a giveaway ends, so swap a
      // "yes" for the "not right now" answer once its end has passed.
      var yes = document.querySelector("[data-until]");
      if (yes && yes.dataset.until && new Date(yes.dataset.until) <= new Date()) {
        yes.hidden = true;
        document.querySelector("[data-after]").hidden = false;
      }
    </script>
  </body>
</html>
`;
}

module.exports = { render, clean };
