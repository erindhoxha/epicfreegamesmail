// Run with: npm test. Checks that the draft waits for Epic's new game (email-v2/create-draft.js). No network is used.
const test = require("node:test");
const assert = require("node:assert/strict");
const { currentItems, subjectFor } = require("../email-v2/create-draft");
const { sponsorFor } = require("../email-v2/sponsor");

const free = { title: "New Game", isFree: true, isMystery: false };
const soon = { title: "New Game", isFree: false, isMystery: false };
const hidden = { title: "Mystery Game", isFree: true, isMystery: true };

test("the draft waits until Epic's feed has the new game, with its name", async () => {
  const feed = [[soon], [], [hidden], [free, { ...hidden, isFree: false }]];
  let waits = 0;
  const items = await currentItems(async () => feed.shift(), async () => waits++);
  assert.equal(items[0].title, "New Game");
  assert.equal(waits, 3);
});

test("if the new game never shows up, no draft is made", async () => {
  await assert.rejects(currentItems(async () => [soon], async () => {}), /no draft made/);
});

test("on a sponsored day the sponsor is named in the subject", () => {
  const daily = [{ title: "New Game", isDaily: true }];
  assert.equal(subjectFor(daily, true, null), "Claim today's game: New Game");
  assert.equal(subjectFor(daily, true, sponsorFor(new Date("2026-12-24T16:17:00Z"))), "Claim today's game: New Game + Valor MMO");
  assert.equal(subjectFor(daily, true, sponsorFor(new Date("2026-12-25T16:17:00Z"))), "Claim today's game: New Game + Valor MMO");
  assert.equal(subjectFor(daily, false, sponsorFor(new Date("2026-12-24T16:17:00Z")), "Thu Dec 24 2026"), "Claim this week's games - Thu Dec 24 2026 + Valor MMO");
});
