// Builds the list of games for the email from the Epic free games feed.
// Fetches this week's games from Epic's feed. Sends nothing.
const axios = require("axios");
const { format } = require("date-fns");
const { steamPrice } = require("../free-games/steam-price");

const SKIP_TITLES = new Set([
  "LISA: The Definitive Edition",
  "Ghostrunner 2",
  "Monument Valley",
  "Castlevania Anniversary Collection",
  "Eternal Threads",
  "Lost Castle: The Old Ones Awaken",
]);

const getActiveOffer = (game) => {
  const now = new Date();
  const offers = (game.promotions?.promotionalOffers || [])
    .flatMap((o) => o.promotionalOffers || [])
    .filter((o) => new Date(o.startDate) <= now && now < new Date(o.endDate));
  return offers.find((o) => o.discountSetting?.discountPercentage === 0) || offers[0];
};

// Epic's dates are UTC and the email labels them GMT, so format them in UTC whatever
// time zone the machine is in (date-fns formats in local time).
const fmt = (date) => {
  const d = new Date(date);
  return format(new Date(d.getTime() + d.getTimezoneOffset() * 60000), "do 'of' MMMM, h a");
};

const pickImage = (game) => {
  const byType = (type) => game.keyImages.find((img) => img.type === type)?.url;
  return (
    byType("DieselGameBoxWide") ||
    byType("DieselStoreFrontWide") ||
    byType("OfferImageWide") ||
    game.keyImages[2]?.url ||
    game.keyImages[0]?.url ||
    game.keyImages[1]?.url
  );
};

const sortFreeFirst = (elements) =>
  elements
    .map((element, originalIndex) => ({ ...element, originalIndex }))
    .sort((a, b) => {
      const aDiscount = getActiveOffer(a)?.discountSetting?.discountPercentage;
      const bDiscount = getActiveOffer(b)?.discountSetting?.discountPercentage;
      if (aDiscount === 0 && bDiscount !== 0) return -1;
      if (bDiscount === undefined) return -1;
      if (aDiscount !== 0 && bDiscount > 0) return 1;
      return a.originalIndex - b.originalIndex;
    });

function toItem(game) {
  const activeOffer = getActiveOffer(game);
  const endDate = activeOffer?.endDate ? fmt(activeOffer.endDate) : undefined;
  const upcomingDate = game.promotions?.upcomingPromotionalOffers[0]?.promotionalOffers[0].startDate;

  const isMystery = game.title.includes("Mystery Game");
  const title = isMystery ? "Mystery Game" : game.title;
  const description = isMystery || game.description === title ? "" : game.description;

  const isFree = activeOffer?.discountSetting?.discountPercentage === 0;
  // Over the holidays Epic gives away a new game each day, free for 24 hours (the usual ones last a week).
  const isDaily =
    isFree && activeOffer?.endDate && new Date(activeOffer.endDate) - new Date(activeOffer.startDate) <= 36 * 60 * 60 * 1000;
  const isDiscount = activeOffer?.discountSetting?.discountPercentage > 0;
  const price = isFree || isDiscount ? game.price?.totalPrice?.fmtPrice.originalPrice : "";
  const discountedPrice = isDiscount ? game.price?.totalPrice?.fmtPrice.discountPrice || "" : "";

  let status;
  if (isFree) status = `Free now until ${endDate} GMT`;
  else if (isDiscount && discountedPrice !== "0") status = `Discounted now until ${endDate} GMT`;
  else if (isMystery && upcomingDate) status = `Unlocking from ${fmt(upcomingDate)} GMT`;
  else status = `Coming soon${upcomingDate ? ` from ${fmt(upcomingDate)} GMT` : ""}`;

  const slugInner = game.offerType === "BUNDLE" ? "bundles" : "p";
  const pageSlug = game.pageSlug || game.catalogNs.mappings?.[0]?.pageSlug || game.productSlug;

  return {
    title,
    description,
    status,
    image: pickImage(game),
    url: isFree || isDiscount ? `https://store.epicgames.com/en-US/${slugInner}/${pageSlug}` : "",
    price: price === "0" ? "" : price || "",
    discountedPrice: discountedPrice !== "0" ? discountedPrice : "",
    endsAt: activeOffer?.endDate ? Date.parse(activeOffer.endDate) : null,
    upcomingAt: upcomingDate ? Date.parse(upcomingDate) : null,
    isFree,
    isDaily: Boolean(isDaily),
    isMystery,
    isDiscount: isDiscount && discountedPrice !== "0",
  };
}

// Epic's feed keeps a game listed for a while after its giveaway ends, with no current or upcoming
// offer. Without this it showed in the next email as "Coming soon".
const hasOffer = (item) => item.isFree || item.isDiscount || Boolean(item.upcomingAt);

async function fetchItems() {
  const res = await axios.get("https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions", {
    params: { locale: "en-gb", includeAll: "true" },
  });
  const items = sortFreeFirst(res.data.data.Catalog.searchStore.elements)
    .filter((game) => game.promotions)
    .filter((game) => !SKIP_TITLES.has(game.title))
    .map(toItem)
    .filter(hasOffer);

  // A free game with no price in Epic's feed (the holiday Mystery Games): take the normal
  // price, and the description if that's missing too, from Steam when it sells the game.
  for (const item of items) {
    if (!item.isFree || item.price || item.title === "Mystery Game") continue;
    const steam = await steamPrice(item.title);
    if (!steam) continue;
    item.price = `US$${(steam.cents / 100).toFixed(2)}`;
    if (!item.description) item.description = steam.description;
  }
  return items;
}

// The holiday event is on when a free game is a one-day giveaway.
const isHoliday = (items) => items.some((i) => i.isDaily);

module.exports = { fetchItems, isHoliday, toItem, hasOffer };
