// Run with: npm test. Checks when a paid ad is in the email (email-v2/sponsor.js). No network is used.
const test = require("node:test");
const assert = require("node:assert/strict");
const { sponsorFor } = require("../email-v2/sponsor");
const { buildHtml, buildText } = require("../email-v2/template");

test("an ad is only in the email of its booked day, New York time", () => {
  assert.equal(sponsorFor(new Date("2026-12-23T16:17:00Z")), null);
  assert.equal(sponsorFor(new Date("2026-12-24T04:59:00Z")), null);
  assert.equal(sponsorFor(new Date("2026-12-24T16:17:00Z")).name, "Valor MMO");
  assert.equal(sponsorFor(new Date("2026-12-25T04:59:00Z")).sendDate, "2026-12-24");
  assert.equal(sponsorFor(new Date("2026-12-25T16:17:00Z")).sendDate, "2026-12-25");
  assert.equal(sponsorFor(new Date("2026-12-26T16:17:00Z")), null);
});

test("the ad keeps the sponsor's own tag and is labelled in both versions of the email", () => {
  const ad = sponsorFor(new Date("2026-12-24T16:17:00Z"));
  const url = new URL(ad.url);
  assert.equal(url.searchParams.get("utm_content"), "epic-free-games-mail");
  assert.equal(url.searchParams.get("utm_campaign"), "sponsor-valor-mmo-2026-12-24");
  assert.equal(url.hash, "#download");
  const html = buildHtml([], ad);
  assert.match(html, /Sponsored/);
  assert.ok(html.includes("on Windows and Linux.")); // not cut short
  assert.ok(html.includes("Play the free pre-alpha"));
  assert.match(buildText([], ad), /Sponsored: Valor MMO/);
});

test("the ad comes after today's free game and before the Mystery Game", () => {
  const ad = sponsorFor(new Date("2026-12-24T16:17:00Z"));
  const items = [
    { title: "Today's Pick", status: "Free now until 25th of December, 4 PM GMT", url: "https://example.com", isFree: true, isDaily: true },
    { title: "Mystery Game", status: "Unlocking from 25th of December, 4 PM GMT", url: "", isFree: false },
  ];
  const inOrder = (text, ...parts) => {
    const at = parts.map((p) => text.indexOf(p));
    assert.ok(at.every((n, i) => n > (i ? at[i - 1] : -1)), `${parts} at ${at}`);
  };
  inOrder(buildHtml(items, ad), "Free now until", "Sponsored", "Unlocking from");
  inOrder(buildText(items, ad), "Free now until", "Sponsored:", "Unlocking from");
  // Nothing free yet: the ad isn't put first.
  inOrder(buildText([items[1]], ad), "Unlocking from", "Sponsored:");
});
