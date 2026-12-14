// Writes welcome-email.json: the welcome email, ready to send except for the unsubscribe link.
// The signup service (worker/index.js in the freegamesmail repo) fetches it from the site for each
// new subscriber. It isn't used after validUntil, when the first of its games stops being free.
// Sends nothing. Run by .github/workflows/free-games-list.yml.
// Usage (from the repo root): node email-v2/welcome-file.js
const fs = require("fs");
const path = require("path");
const { fetchItems } = require("./items");
const { buildWelcomeHtml, buildWelcomeText } = require("./template");

const OUT = path.join(__dirname, "..", "welcome-email.json");

(async () => {
  const items = await fetchItems();
  const free = items.filter((i) => i.isFree);
  if (!free.length) throw new Error("No free games in Epic's feed; keeping the old file");
  const ends = free.map((i) => i.endsAt).filter(Boolean);
  const email = { validUntil: ends.length ? Math.min(...ends) : null, html: buildWelcomeHtml(items), text: buildWelcomeText(items) };
  fs.writeFileSync(OUT, `${JSON.stringify(email)}\n`);
  console.log(`${free.length} free games -> welcome-email.json`);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
