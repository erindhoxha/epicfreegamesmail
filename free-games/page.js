// HTML for free-games.html: every Epic giveaway as a compact list, styled like the rest
// of the site (narrow column) on the navy of the email's dark mode. Months open and close on click, a year
// picker (all years by default) narrows it to one year, and a search box finds a game across all years.
// Everything is in the HTML, so search engines see the whole list; the controls only hide parts.
const SITE = "https://epicfreegamesmail.com";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = MONTHS.map((m) => m.slice(0, 3));

const esc = (value = "") =>
  String(value).replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch],
  );

const shortDate = (iso) => {
  const d = new Date(iso);
  return `${SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
};

// "Dec 3 – Dec 10, 2026", or "Dec 31, 2025 – Jan 1, 2026" across a new year.
function dateRange(g) {
  const from = new Date(g.free_from);
  if (!g.free_until) return `From ${shortDate(g.free_from)}, ${from.getUTCFullYear()}`;
  const until = new Date(g.free_until);
  const sameYear = from.getUTCFullYear() === until.getUTCFullYear();
  return `${shortDate(g.free_from)}${sameYear ? "" : `, ${from.getUTCFullYear()}`} – ${shortDate(g.free_until)}, ${until.getUTCFullYear()}`;
}

const money = (g) =>
  g.original_price
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: g.currency || "USD" }).format(g.original_price)
    : "";

function status(g, now) {
  if (new Date(g.free_from) > now) return "Next week";
  if (!g.free_until || new Date(g.free_until) > now) return "Free now";
  return "";
}

// Groups games by the year and month their giveaway started (UTC), newest first.
function group(games) {
  const years = new Map();
  for (const g of games) {
    const d = new Date(g.free_from);
    const y = d.getUTCFullYear();
    if (!years.has(y)) years.set(y, new Map());
    const months = years.get(y);
    if (!months.has(d.getUTCMonth())) months.set(d.getUTCMonth(), []);
    months.get(d.getUTCMonth()).push(g);
  }
  return years;
}

function row(g, now) {
  const tag = status(g, now);
  const letter = esc((g.title.match(/[A-Za-z0-9]/) || ["?"])[0].toUpperCase());
  // The letter sits behind the picture and shows if there's no picture or it fails to load.
  // Pictures load lazily, so closed months don't download theirs.
  const img = g.image ? `<img src="${esc(g.image)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : "";
  const inner = `
              <span class="thumb" aria-hidden="true">${letter}${img}</span>
              <span class="info">
                <span class="name">${esc(g.title)}${tag ? ` <span class="pill">${tag}</span>` : ""}</span>
                <span class="sub">${esc(dateRange(g))}${money(g) ? ` · normally ${esc(money(g))}` : ""}</span>
              </span>`;
  const search = esc(g.title.toLowerCase());
  return g.url
    ? `
            <li data-name="${search}"><a class="row" href="${esc(g.url)}" target="_blank" rel="noopener">${inner}
              <span class="go" aria-hidden="true">&rarr;</span></a></li>`
    : `
            <li data-name="${search}"><div class="row">${inner}</div></li>`;
}

// Structured data for the list page: a collection page within the site, and a breadcrumb trail
// (Home > Free games) that Google can show in search results. "<" is escaped so a game name can't
// close the script tag.
function structuredData(url, name, description) {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": url,
        url,
        name,
        description,
        inLanguage: "en",
        isPartOf: { "@id": `${SITE}/#website` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: "Free games", item: url },
        ],
      },
    ],
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

function render(games, now) {
  const years = group(games);
  const yearList = [...years.keys()];
  const newest = yearList[0];
  const first = yearList[yearList.length - 1];
  const updated = now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

  const options = [
    `<option value="all" selected>All years</option>`,
    ...yearList.map((y) => `<option value="${y}">${y}</option>`),
  ].join("");

  const sections = yearList
    .flatMap((y, yi) =>
      [...years.get(y).entries()].map(
        ([m, list], mi) => `
        <details class="month" data-year="${y}" id="${MONTHS[m].toLowerCase()}-${y}"${yi === 0 && mi < 2 ? " open" : ""}>
          <summary>
            <span>${MONTHS[m]} ${y}</span>
            <span class="n">${list.length} ${list.length === 1 ? "game" : "games"}</span>
          </summary>
          <ul>${list.map((g) => row(g, now)).join("")}
          </ul>
        </details>`,
      ),
    )
    .join("");

  const title = `Epic Free Games List ${first}–${newest}: Every Free Game on the Epic Games Store`;
  const description = `Every game the Epic Games Store has given away for free since December ${first}: ${games.length} giveaways, with the dates each one was free.`;

  return `<!DOCTYPE html>
<!-- Generated by free-games/build.js and free-games/page.js. Edit those, not this file. -->
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${SITE}/img/og-image.jpg" />
    <meta property="og:url" content="${SITE}/free-games.html" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Epic Free Games Mail" />
    <link rel="canonical" href="${SITE}/free-games.html" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <meta name="theme-color" content="#0E1424" />
    <meta name="robots" content="index, follow" />
    <link href="./styles/nav.css" rel="stylesheet" />
    <style>
      /* Navy, the same as the email's dark mode (email-v2/template.js). */
      :root {
        --bg: #0e1424; --raised: #111a2e; --hover: #17223a; --line: #1f2a44;
        --ink: #d5dce6; --text: #98a4b6; --muted: #8a97ad; --link: #6ea8ff;
        --font: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      }
      * { box-sizing: border-box; }
      body { margin: 0; background: var(--bg); color: var(--text); font-family: var(--font); line-height: 1.5; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
      main { max-width: 640px; margin: 0 auto; padding: 32px 16px 64px; }
      a { color: var(--link); }

      h1 { margin: 0 0 12px; color: var(--ink); font-size: 30px; line-height: 1.2; }
      .lead { margin: 0; }
      .updated { margin: 8px 0 0; color: var(--muted); font-size: 14px; }

      .tools { position: sticky; top: 0; z-index: 2; display: flex; gap: 8px; margin: 28px -16px 8px; padding: 12px 16px; background: var(--bg); border-bottom: 1px solid var(--line); }
      .tools input, .tools select { height: 40px; margin: 0; border: 1px solid var(--line); border-radius: 8px; background-color: var(--raised); color: var(--ink);
                                    font: inherit; font-size: 15px; outline: none; }
      .tools input { flex: 1; min-width: 0; padding: 0 12px; }
      /* Own arrow instead of the browser's, so the dropdown matches the search box. */
      .tools select { flex: none; padding: 0 36px 0 12px; cursor: pointer; -webkit-appearance: none; appearance: none;
                      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%238a97ad' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
                      background-repeat: no-repeat; background-position: right 12px center; }
      .tools select option { background: var(--raised); color: var(--ink); }
      .tools input:hover, .tools select:hover { border-color: #2c3d63; }
      .tools input:focus, .tools select:focus { border-color: var(--link); box-shadow: 0 0 0 3px rgba(110, 168, 255, .2); }
      .tools select:disabled { opacity: .5; cursor: default; }
      .tools input::placeholder { color: var(--muted); }
      .empty { color: var(--muted); }

      details.month { border-bottom: 1px solid var(--line); }
      details.month[hidden] { display: none; }
      summary { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 4px -8px; padding: 12px; border-radius: 8px;
                cursor: pointer; list-style: none; color: var(--ink); font-size: 18px; font-weight: 700; transition: background-color 120ms; }
      summary:hover { background: var(--hover); }
      summary:hover::before, summary:hover .n { color: var(--text); }
      summary::-webkit-details-marker { display: none; }
      summary::before { content: "+"; width: 16px; color: var(--muted); font-weight: 400; }
      details[open] > summary::before { content: "\\2212"; }
      summary > span:first-child { flex: 1; }
      .n { color: var(--muted); font-size: 14px; font-weight: 400; }

      ul { margin: 0 0 12px; padding: 0; list-style: none; }
      li[hidden] { display: none; }
      .row { display: flex; align-items: center; gap: 14px; padding: 8px; border-radius: 8px; color: inherit; text-decoration: none; }
      a.row:hover { background: var(--hover); }
      a.row:hover .go { color: var(--ink); }
      .thumb { position: relative; flex: none; display: flex; align-items: center; justify-content: center; width: 96px; height: 45px; overflow: hidden;
               border-radius: 6px; background: var(--raised); color: var(--muted); font-weight: 700; }
      .thumb img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .info { display: flex; flex: 1; flex-direction: column; min-width: 0; }
      .name { color: var(--ink); font-weight: 600; }
      .sub { color: var(--muted); font-size: 14px; }
      .pill { margin-left: 4px; padding: 1px 6px; border: 1px solid var(--link); border-radius: 4px; color: var(--link); font-size: 11px; font-weight: 600; white-space: nowrap; }
      .go { color: var(--muted); }

      .signup { margin-top: 40px; padding: 20px; border: 1px solid var(--line); border-radius: 8px; }
      .signup p { margin: 0 0 8px; }
      .signup strong { color: var(--ink); }
      footer { margin-top: 32px; color: var(--muted); font-size: 13px; }
      a:focus-visible, summary:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
    </style>
    ${structuredData(`${SITE}/free-games.html`, title, description)}
  </head>
  <body>
    <nav class="site-nav" aria-label="Main">
      <div class="site-nav-inner">
        <a class="site-nav-brand" href="/"><img src="/favicon.svg" alt="" /><span>Epic Free Games Mail</span></a>
        <div class="site-nav-links">
          <a href="/free-games.html" aria-current="page">Free games</a>
          <a href="/advertise.html">Advertise</a>
          <a class="site-nav-cta" href="/#subscribe">Subscribe</a>
        </div>
      </div>
    </nav>
    <main>
      <h1>Every free game on the Epic Games Store</h1>
      <p class="lead">All ${games.length} games Epic has given away since December ${first}, and when each one was free.</p>
      <p class="updated">Updated ${updated}</p>

      <div class="tools">
        <input type="search" id="q" placeholder="Search ${games.length} games" aria-label="Search games" />
        <select id="year" aria-label="Year">${options}</select>
      </div>
      <p class="empty" id="empty" hidden>No games match that search.</p>
${sections}

      <div class="signup">
        <p><strong>Want the next ones in your inbox?</strong></p>
        <p>Epic Free Games Mail emails you the new free games every Thursday.</p>
        <a href="./index.html">Sign up for free &rarr;</a>
      </div>
      <footer>
        Images from Steam and the Epic Games Store. Not affiliated with Epic Games or Valve.
        <a href="./privacy-policy.html">Privacy Policy</a>
      </footer>
    </main>
    <script>
      var months = Array.prototype.slice.call(document.querySelectorAll("details.month"));
      var q = document.getElementById("q");
      var year = document.getElementById("year");
      var empty = document.getElementById("empty");

      // Shows the chosen year's months, or with a search, matching games from every year.
      function update() {
        var term = q.value.trim().toLowerCase();
        var any = false;
        months.forEach(function (m) {
          var shown = 0;
          m.querySelectorAll("li").forEach(function (li) {
            var match = !term || li.dataset.name.indexOf(term) !== -1;
            li.hidden = !match;
            if (match) shown++;
          });
          var inYear = term || year.value === "all" || m.dataset.year === year.value;
          m.hidden = !inYear || shown === 0;
          if (term && shown) m.open = true;
          if (!m.hidden) any = true;
        });
        year.disabled = !!term;
        empty.hidden = any;
      }
      q.addEventListener("input", update);
      year.addEventListener("change", update);

      // A link to #march-2024 opens that month.
      var linked = location.hash && document.getElementById(location.hash.slice(1));
      if (linked && linked.dataset.year) linked.open = true;
      update();
      if (linked) linked.scrollIntoView();
    </script>
  </body>
</html>
`;
}

module.exports = { render };
