// Run with: npm test. Checks who gets the catch-up email and when (email-v2/catch-up.js). No network is used.
const test = require("node:test");
const assert = require("node:assert/strict");
const { latestCampaign, isSettled, joinedAfter, isCurrent } = require("../email-v2/catch-up");
const { buildHtml } = require("../email-v2/template");

const EPIC = 10422731;
const sent = { ID: 2, ListID: EPIC, NewsLetterID: 20, SendStartAt: "2026-12-22T16:42:42Z", SendEndAt: "2026-12-22T16:42:45Z" };
const now = Date.parse("2026-12-22T18:00:00Z");
const game = (title, over = {}) => ({
  title, status: "Free now until 23rd of December, 4 PM GMT", url: "https://example.com", isFree: true, isDaily: true,
  endsAt: Date.parse("2026-12-23T16:00:00Z"), ...over,
});
const soon = (title) => game(title, { status: "Coming soon from 23rd of December, 4 PM GMT", url: "", isFree: false, isDaily: false, endsAt: null });

test("the campaign is the last one sent to the Epic list, not another store's or a one-off email", () => {
  const older = { ...sent, ID: 1, SendStartAt: "2026-12-21T16:25:52Z" };
  const steam = { ...sent, ID: 3, ListID: 10597921, SendStartAt: "2026-12-22T17:00:00Z" };
  const oneOff = { ...sent, ID: 4, NewsLetterID: 0, SendStartAt: "2026-12-22T17:00:00Z" };
  assert.equal(latestCampaign([older, steam, sent, oneOff]).ID, 2);
  assert.equal(latestCampaign([steam]), undefined);
});

test("it waits until a campaign has finished sending", () => {
  assert.equal(isSettled(sent, Date.parse("2026-12-22T16:50:00Z")), false);
  assert.equal(isSettled({ ...sent, SendEndAt: "" }, now), false);
  assert.equal(isSettled(sent, now), true);
});

test("only subscribed people who joined after the send are considered", () => {
  const m = (ContactID, SubscribedAt, over) => ({ ContactID, SubscribedAt, IsActive: true, IsUnsubscribed: false, ...over });
  const members = [
    m(1, "2026-12-22T16:38:45Z"),
    m(2, "2026-12-22T16:53:21Z"),
    m(3, "2026-12-22T17:00:00Z", { IsUnsubscribed: true }),
    m(4, "2026-12-22T17:00:00Z", { IsActive: false }),
  ];
  assert.deepEqual(joinedAfter(members, sent).map((x) => x.ContactID), [2]);
});

test("the email is current while its own games are free, with 2 hours left", () => {
  const items = [game("Tom & Jerry's <Game>"), soon("Next Game")];
  const html = buildHtml(items, null);
  assert.equal(isCurrent(html, items, now), true);
  assert.equal(isCurrent(html, items, Date.parse("2026-12-23T14:30:00Z")), false);
  assert.equal(isCurrent(html, [], now), false);
});

test("a game the email only announced as coming soon doesn't keep it current", () => {
  const html = buildHtml([game("Old Game"), soon("Next Game")], null);
  assert.equal(isCurrent(html, [game("Next Game", { endsAt: Date.parse("2026-12-24T16:00:00Z") })], now), false);
});
