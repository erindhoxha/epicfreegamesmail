// The "Epic free games this week" section of the home page. build.js writes it into index.html
// between the <!-- free-now:start --> and <!-- free-now:end --> markers every Thursday,
// so it's plain HTML (no loading, and search engines see it). Same card style as the email.
const { yearPath, resized } = require("./page");
const { gamePages } = require("./data");

const esc = (value = "") =>
  String(value).replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch],
  );

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "Dec 10, 4 PM GMT"
function when(iso) {
  const d = new Date(iso);
  const h = d.getUTCHours();
  const hour = `${h % 12 || 12}${d.getUTCMinutes() ? `:${String(d.getUTCMinutes()).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${hour} GMT`;
}

// The same, as HTML: times.js changes it to the visitor's own time zone.
const localTime = (iso) => `<time datetime="${new Date(iso).toISOString()}" data-local>${when(iso)}</time>`;

const money = (g) =>
  g.original_price
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: g.currency || "USD" }).format(g.original_price)
    : "";

// In the corner of the card. What it sends; share.js opens the share menu.
function shareButton(g) {
  const until = g.free_until ? `until ${when(g.free_until).split(",")[0]}` : "right now";
  return `<button type="button" data-share="${esc(`${g.title} is free on the Epic Games Store ${until}.`)}" data-url="https://epicfreegamesmail.com/?utm_source=share" aria-label="Share ${esc(g.title)}" hidden class="text-ink"></button>`;
}

// One compact row per game: small picture, title, deadline and price. Kept small on purpose,
// so it doesn't repeat the big email card shown in the picture beside it.
function card(g) {
  const letter = esc((g.title.match(/[A-Za-z0-9]/) || ["?"])[0].toUpperCase());
  const img = g.image ? `<img src="${esc(resized(g.image, 240))}" alt="" class="absolute inset-0 h-full w-full object-cover" onerror="this.remove()" />` : "";
  const price = money(g)
    ? `<span><span class="text-muted line-through">${esc(money(g))}</span>&nbsp; <strong class="text-ink">Free</strong></span>`
    : "";
  return `
          <div class="relative mt-4 w-full md:max-w-md">
          <a href="${esc(g.url)}" target="_blank" rel="noopener" class="group flex w-full items-center gap-4 rounded-lg border border-navy-line bg-navy-raised p-3 hover:border-link hover:bg-navy-hover">
            <span class="relative flex h-[63px] w-[112px] shrink-0 items-center justify-center overflow-hidden rounded-md bg-navy-hover font-bold text-muted" aria-hidden="true">${letter}${img}</span>
            <span class="min-w-0 flex-1">
              <span class="block truncate font-bold text-ink" style="padding-right: 28px">${esc(g.title)}</span>
              <span class="block text-sm text-muted">${g.free_until ? `Until ${localTime(g.free_until)}` : "Free for a limited time"}</span>
              <span class="flex text-sm">${price}<span class="hidden shrink-0 font-semibold text-link group-hover:underline sm:inline" style="margin-left: auto">Claim &rarr;</span></span>
            </span>
          </a>
          ${shareButton(g)}
          </div>`;
}

// The next free game, with a timer: the same shape as the card above it, but with a dashed border
// and no fill, as it isn't out yet. A Mystery Game has Epic's
// wrapped present for a picture ("?" if it doesn't load) and links to the past ones.
// countdown.js runs the timer; without it, only the time shows.
function nextGame({ at, next, mystery, image }) {
  const name = [...next.map((g) => g.title), ...(mystery ? ["Mystery Game"] : [])].join(", ") || "Next free game";
  const game = mystery ? null : next[0];
  const href = mystery ? "/epic-mystery-games" : game?.url || "https://store.epicgames.com/en-US/free-games";
  const target = mystery ? "" : ' target="_blank" rel="noopener"';
  const picture = resized(mystery ? image : game?.image, 240);
  const img = picture ? `<img src="${esc(picture)}" alt="" class="absolute inset-0 h-full w-full object-cover" onerror="this.remove()" />` : "";
  return `
          <div id="countdown" data-next="${at}" class="mt-4 w-full md:max-w-md">
            <div data-running>
              <a href="${esc(href)}"${target} class="flex items-center gap-4 rounded-lg border border-dashed border-muted p-3 hover:border-link">
                <span class="relative flex h-[63px] w-[112px] shrink-0 items-center justify-center overflow-hidden rounded-md bg-navy-hover text-xl font-bold text-muted" aria-hidden="true">?${img}</span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-bold text-ink">${esc(name)}</span>
                  <span class="block text-sm text-muted">Unlocks ${localTime(at)}</span>
                  <span data-clock hidden><span role="timer" class="block text-xl font-bold tabular-nums text-white"></span></span>
                </span>
              </a>
            </div>
            <p data-live hidden>The new free game is unlocking. It shows up here in a minute or two, or <a href="https://store.epicgames.com/en-US/free-games" target="_blank" rel="noopener" class="text-link underline">see it on Epic now</a>.</p>
          </div>
          <script src="/countdown.js?v=3" defer></script>`;
}

// Other games free on Epic that aren't its own giveaway (extras.js): two small cards to a row.
// GamerPower's terms ask for a link back: it's at the bottom of index.html and welcome.html.
function extrasGrid(extras) {
  if (!extras.length) return "";
  return `
          <div class="mt-6 w-full md:max-w-md">
            <h3 class="font-bold text-ink">Also free on Epic</h3>
            <p class="text-sm text-muted">Smaller games you can claim and keep too.</p>
            <div class="mt-3 grid grid-cols-2 gap-3">${extras
              .map((g) => `
              <a href="${esc(g.url)}" target="_blank" rel="noopener" class="overflow-hidden rounded-lg border border-navy-line bg-navy-raised hover:border-link hover:bg-navy-hover">
                <span class="block bg-navy-hover" style="aspect-ratio: 460 / 215" aria-hidden="true">${g.image ? `<img src="${esc(resized(g.image, 480))}" alt="" loading="lazy" class="h-full w-full object-cover" onerror="this.remove()" />` : ""}</span>
                <span class="block px-3 py-2">
                  <span class="block truncate text-sm font-bold text-ink">${esc(g.title)}</span>
                  <span class="block text-xs text-muted">${money(g) ? `<span class="line-through">${esc(money(g))}</span>&nbsp; ` : ""}Until ${esc(when(g.free_until).split(",")[0])}</span>
                </span>
              </a>`)
              .join("")}
            </div>
          </div>`;
}

// A panel linking to each year's page, with how many games it has, so visitors and search engines
// can reach them from the home page. Latest 8 only, to fill two rows; the full list links to the rest.
function yearGrid(games, years) {
  const count = (y) => games.filter((g) => new Date(g.free_from).getUTCFullYear() === y).length;
  return `
          <nav aria-labelledby="by-year" class="mt-6 w-full md:max-w-md">
            <h3 id="by-year" class="font-bold text-ink">Every free game since 2018</h3>
            <div class="mt-3 grid grid-cols-4 gap-px overflow-hidden rounded-lg border border-navy-line bg-navy-line text-center">${years
              .slice(0, 8)
              .map((y) => `
              <a href="${yearPath(y)}" class="bg-navy-raised py-2 hover:bg-navy-hover"><span class="block font-bold text-ink">${y}</span> <span class="block text-xs text-muted">${count(y)} games</span></a>`)
              .join("")}
            </div>
            <a href="/free-games" class="mt-3 inline-block text-sm text-link underline">See them all in one list</a>
          </nav>`;
}

const LIST_BUTTON = `
          <a href="/free-games" class="mt-4 inline-flex items-center gap-2 rounded-md border border-navy-line bg-navy-raised px-4 py-2 font-semibold text-ink hover:border-link hover:bg-navy-hover">See every free game since 2018 <span aria-hidden="true">&rarr;</span></a>`;

const SHARE_SCRIPT = `
          <script src="/share.js" defer></script>`;
const TIMES_SCRIPT = `
          <script src="/times.js" defer></script>`;

// Links to the pages of the games Epic gave away most often (game.js), so search engines reach
// them from the home page, and to the holiday mystery games.
const TOP_REPEATS = 8;
function repeatLinks(games) {
  const top = [...gamePages(games).values()]
    .sort((a, b) => b.giveaways.length - a.giveaways.length || b.giveaways[0].free_from.localeCompare(a.giveaways[0].free_from))
    .slice(0, TOP_REPEATS);
  return `
          <nav aria-labelledby="repeats" class="mt-6 w-full md:max-w-md">
            <h3 id="repeats" class="font-bold text-ink">Given away more than once</h3>
            <ul class="mt-2 text-sm">${top
              .map((p) => `
              <li class="flex justify-between gap-3 border-b border-navy-line py-1.5"><a href="${p.path}" class="text-link underline">${esc(p.title.replace(/[®™]/g, ""))}</a><span class="shrink-0 text-muted">${p.giveaways.length} times</span></li>`)
              .join("")}
            </ul>
            <p class="mt-3 text-sm">Every December Epic also gives away a game a day: <a href="/epic-mystery-games" class="text-link underline">see every holiday mystery game</a>.</p>
          </nav>`;
}

// The games free on Epic right now, oldest giveaway first.
const currentGames = (games, now) =>
  games
    .filter((g) => g.url && new Date(g.free_from) <= now && (!g.free_until || new Date(g.free_until) > now))
    .sort((a, b) => a.free_from.localeCompare(b.free_from));

const listOf = (names) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] || "");

// The home page's description names what's free now, so search results show this week's game,
// and structured data tells search engines each one is free (a $0 offer) until when.
function homeHead(games, now) {
  const current = currentGames(games, now);
  const names = current.map((g) => g.title.replace(/[®™]/g, "").trim());
  const until = current.find((g) => g.free_until)?.free_until;
  const description = current.length
    ? `Free on the Epic Games Store right now: ${listOf(names)}${until ? `, until ${when(until).split(",")[0]}` : ""}. See next week's free games and every past one, and get an email when new ones drop.`
    : "This week's free games on the Epic Games Store, with the deadline to claim each one, plus an email every Thursday when new ones drop. Free, no spam.";
  const data = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Free on the Epic Games Store this week",
    numberOfItems: current.length,
    itemListElement: current.map((g, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "VideoGame",
        name: names[i],
        url: g.url,
        ...(g.image && { image: resized(g.image, 640) }),
        gamePlatform: "PC",
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
          url: g.url,
          availability: "https://schema.org/InStock",
          validFrom: g.free_from,
          ...(g.free_until && { validThrough: g.free_until }),
        },
      },
    })),
  };
  return { description, structuredData: JSON.stringify(data).replace(/</g, "\\u003c") };
}

// years: the years to link to (home page only; the welcome page has a button to the full list instead).
// upcoming: { at, mystery, image } from Epic's feed: when the next free game starts, and whether it's
// a Mystery Game (those aren't in games), with its picture. Without it, the next one starts when a current one ends.
// extras: other free games on Epic, from extras.js.
function renderHome(games, now, upcoming, extras = [], years = []) {
  const current = currentGames(games, now);
  const starts = games.map((g) => g.free_from).filter((iso) => new Date(iso) > now);
  const ends = current.map((g) => g.free_until).filter(Boolean);
  const at = upcoming?.at || [...starts, ...ends].sort()[0];
  const next = games.filter((g) => g.free_from === at);

  const cards = current.length
    ? current.map(card).join("")
    : `
          <p class="mt-4">No free game right now. New ones arrive on Thursdays.</p>`;

  return `<!-- free-now:start (generated by free-games/build.js, don't edit by hand) -->
        <div>
          <h2 class="text-xl font-bold text-ink">Epic free games this week</h2>
          <p class="mt-1 text-sm text-muted">Claim it before it ends and it's yours to keep.</p>${cards}${current.length ? SHARE_SCRIPT : ""}${at ? nextGame({ at, next, mystery: upcoming?.mystery, image: upcoming?.image }) : ""}${current.length || at ? TIMES_SCRIPT : ""}${extrasGrid(extras)}${years.length ? `${yearGrid(games, years)}${repeatLinks(games)}` : LIST_BUTTON}
        </div>
        <!-- free-now:end -->`;
}

module.exports = { renderHome, homeHead };
