// The "Epic free games this week" section of the home page. build.js writes it into index.html
// between the <!-- free-now:start --> and <!-- free-now:end --> markers every Thursday,
// so it's plain HTML (no loading, and search engines see it). Same card style as the email.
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

const money = (g) =>
  g.original_price
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: g.currency || "USD" }).format(g.original_price)
    : "";

// One compact row per game: small picture, title, deadline and price. Kept small on purpose,
// so it doesn't repeat the big email card shown in the picture beside it.
function card(g) {
  const letter = esc((g.title.match(/[A-Za-z0-9]/) || ["?"])[0].toUpperCase());
  const img = g.image ? `<img src="${esc(g.image)}" alt="" class="absolute inset-0 h-full w-full object-cover" onerror="this.remove()" />` : "";
  const price = money(g)
    ? `<span class="block text-sm"><span class="text-muted line-through">${esc(money(g))}</span>&nbsp; <strong class="text-ink">Free</strong></span>`
    : "";
  return `
          <a href="${esc(g.url)}" target="_blank" rel="noopener" class="group mt-4 flex w-full md:max-w-md items-center gap-4 rounded-lg border border-navy-line bg-navy-raised p-3 hover:border-link hover:bg-navy-hover">
            <span class="relative flex h-[63px] w-[112px] shrink-0 items-center justify-center overflow-hidden rounded-md bg-navy-hover font-bold text-muted" aria-hidden="true">${letter}${img}</span>
            <span class="min-w-0 flex-1">
              <span class="block truncate font-bold text-ink">${esc(g.title)}</span>
              <span class="block text-sm text-muted">${g.free_until ? `Until ${esc(when(g.free_until))}` : "Free for a limited time"}</span>
              ${price}
            </span>
            <span class="hidden shrink-0 pr-2 text-sm font-semibold text-link group-hover:underline sm:inline">Claim &rarr;</span>
          </a>`;
}

// The next free game, with a timer. countdown.js runs the timer; without it, only the time shows.
function nextGame({ at, titles, mystery }) {
  const unit = (name, label) =>
    `<span class="rounded-md bg-navy-hover py-1"><span data-${name} class="block text-xl font-bold tabular-nums text-ink">00</span><span class="block text-xs text-muted">${label}</span></span>`;
  const name = [...titles, ...(mystery ? ["Mystery Game"] : [])].map(esc).join(", ");
  const note = mystery
    ? `
              <p class="mt-1 text-sm text-muted">Secret until it goes live. <a href="/epic-mystery-games" class="text-link underline">Past mystery games</a></p>`
    : "";
  return `
          <div id="countdown" data-next="${at}" class="mt-4 w-full md:max-w-md rounded-lg border border-navy-line bg-navy-raised p-3">
            <div data-running>
              <h3 class="font-bold text-ink">${name ? `Next free game: ${name}` : "Next free game"}</h3>
              <p data-when class="text-sm text-muted">${esc(when(at))}</p>${note}
              <div data-clock hidden>
                <div role="timer" class="mt-3 grid grid-cols-4 gap-2 text-center">
                  ${[["days", "days"], ["hours", "hours"], ["minutes", "min"], ["seconds", "sec"]].map((u) => unit(...u)).join("\n                  ")}
                </div>
              </div>
            </div>
            <p data-live hidden>The next free game should be live now. <a href="https://store.epicgames.com/en-US/free-games" target="_blank" rel="noopener" class="text-link underline">See it on Epic</a></p>
          </div>
          <script src="/countdown.js" defer></script>`;
}

// upcoming: { at, mystery } from Epic's feed: when the next free game starts, and whether it's a
// Mystery Game (those aren't in games). Without it, the next one starts when a current one ends.
function renderHome(games, now, upcoming) {
  const current = games
    .filter((g) => g.url && new Date(g.free_from) <= now && (!g.free_until || new Date(g.free_until) > now))
    .sort((a, b) => a.free_from.localeCompare(b.free_from));
  const starts = games.map((g) => g.free_from).filter((iso) => new Date(iso) > now);
  const ends = current.map((g) => g.free_until).filter(Boolean);
  const at = upcoming?.at || [...starts, ...ends].sort()[0];
  const titles = games.filter((g) => g.free_from === at).map((g) => g.title);

  const cards = current.length
    ? current.map(card).join("")
    : `
          <p class="mt-4">No free game right now. New ones arrive on Thursdays.</p>`;

  return `<!-- free-now:start (generated by free-games/build.js, don't edit by hand) -->
        <div>
          <h2 class="text-xl font-bold text-ink">Epic free games this week</h2>
          <p class="mt-1 text-sm text-muted">Claim it before it ends and it's yours to keep.</p>${cards}${at ? nextGame({ at, titles, mystery: upcoming?.mystery }) : ""}
          <a href="/free-games" class="mt-4 inline-flex items-center gap-2 rounded-md border border-navy-line bg-navy-raised px-4 py-2 font-semibold text-ink hover:border-link hover:bg-navy-hover">See every free game since 2018 <span aria-hidden="true">&rarr;</span></a>
        </div>
        <!-- free-now:end -->`;
}

module.exports = { renderHome };
