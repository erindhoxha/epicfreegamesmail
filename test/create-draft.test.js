// Run with: npm test. Checks that the draft waits for Epic's new game (email-v2/create-draft.js). No network is used.
const test = require("node:test");
const assert = require("node:assert/strict");
const { currentItems } = require("../email-v2/create-draft");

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
