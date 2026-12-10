// Some Epic giveaways come with no price in Epic's feed: the holiday "Mystery Game" offers are
// listed at $0, with the title as the description. Many of those games are also sold on Steam,
// so this looks the game up there for its normal US price and short description.
// Returns { cents, description } or null when Steam doesn't sell that game (or edition).
const axios = require("axios");

const simple = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// "Skull and Bones Deluxe Edition" -> base "Skull and Bones", edition "deluxe".
const EDITION =
  /[\s:–-]*\b(digital deluxe|deluxe|standard|premium|gold|ultimate|complete|definitive|enhanced|game of the year|goty)( edition)?$/i;

function splitEdition(title) {
  const m = title.match(EDITION);
  return m ? { base: title.slice(0, m.index).trim(), edition: m[1].toLowerCase() } : { base: title, edition: null };
}

const decode = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

async function steamPrice(title) {
  try {
    const { base, edition } = splitEdition(title);
    const search = await axios.get("https://store.steampowered.com/api/storesearch/", {
      params: { term: base, cc: "us", l: "en" },
      timeout: 10000,
    });
    const app = (search.data.items || []).find((i) => simple(i.name) === simple(base));
    if (!app) return null;

    const res = await axios.get("https://store.steampowered.com/api/appdetails", {
      params: { appids: app.id, cc: "us", l: "en" },
      timeout: 10000,
    });
    const data = res.data[app.id]?.data;
    if (!data) return null;

    let cents = null;
    if (edition) {
      // An edition is one of the app's purchase options, e.g. "Skull and Bones - Deluxe Edition
      // Year 3 - $39.99". Only use it when it isn't on sale, so the price is the normal one.
      const sub = (data.package_groups || [])
        .flatMap((g) => g.subs || [])
        .find((s) => simple(s.option_text).includes(simple(edition)) && simple(s.option_text).startsWith(simple(base)));
      if (sub && !sub.percent_savings_text?.trim()) cents = sub.price_in_cents_with_discount;
    } else if (data.price_overview) {
      cents = data.price_overview.initial; // the normal price, even during a sale
    }
    if (!cents) return null;
    return { cents, description: decode(data.short_description || "") };
  } catch {
    return null; // Steam is only a fallback; never fail the build or the draft over it.
  }
}

module.exports = { steamPrice, splitEdition };
