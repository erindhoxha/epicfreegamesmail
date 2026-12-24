// Run with: npm test. Checks which games from Epic's feed make it into the email (email-v2/items.js). No network is used.
const test = require("node:test");
const assert = require("node:assert/strict");
const { toItem, hasOffer } = require("../email-v2/items");

const DAY = 24 * 60 * 60 * 1000;
const iso = (ms) => new Date(ms).toISOString();
const game = (title, promotions) => ({ title, description: "", keyImages: [], catalogNs: {}, productSlug: "x", promotions });
const offer = (start, end) => [{ promotionalOffers: [{ startDate: iso(start), endDate: iso(end), discountSetting: { discountPercentage: 0 } }] }];

test("a game whose giveaway ended, with nothing coming, is left out", () => {
  const now = Date.now();
  const ended = toItem(game("Fortune Seller", { promotionalOffers: [], upcomingPromotionalOffers: [] }));
  const freeNow = toItem(game("Sea of Stars", { promotionalOffers: offer(now - DAY / 2, now + DAY / 2), upcomingPromotionalOffers: [] }));
  const next = toItem(game("Mystery Game 10", { promotionalOffers: [], upcomingPromotionalOffers: offer(now + DAY / 2, now + DAY) }));
  assert.equal(hasOffer(ended), false);
  assert.equal(hasOffer(freeNow), true);
  assert.equal(hasOffer(next), true);
});
