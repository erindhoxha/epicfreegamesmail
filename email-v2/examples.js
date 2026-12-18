// Builds the example emails linked from the website, using this week's real games:
//   example-email.html            what subscribers get (linked from the home page)
//   example-email-sponsored.html  the same with a "Your game here" ad (linked from advertise.html)
// Sends nothing. Re-run now and then so the games in the examples stay recent, then commit.
// Usage (from the repo root): node email-v2/examples.js
const fs = require("fs");
const path = require("path");
const { fetchItems } = require("./items");
const { fetchExtras } = require("../free-games/extras");
const { buildHtml } = require("./template");

const ROOT = path.join(__dirname, "..");

const SAMPLE_SPONSOR = {
  title: "Your game here",
  description:
    "This is where your ad goes: a short description of your game or product, up to about 170 characters, with your own image and button.",
  image: "https://epicfreegamesmail.com/img/example-sponsor.svg",
  url: "https://epicfreegamesmail.com/advertise",
  cta: "Your button text",
};

// Turns the email into a web page: no search indexing, a bar saying it's an example,
// and a harmless link in place of Mailjet's unsubscribe placeholder.
function asWebPage(html, { note, backHref, backLabel }) {
  const bar = `<div style="padding:12px 16px;background:#0E1424;border-bottom:1px solid #1F2A44;color:#98A4B6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;text-align:center;">${note} <a href="${backHref}" style="color:#6EA8FF;">${backLabel}</a></div>`;
  // Home sits above the email, lined up with its text (the email's 552px column, 16px + 4px in),
  // styled like the .home link on free-games.html.
  const home = `<div style="box-sizing:border-box;max-width:584px;margin:0 auto;padding:24px 20px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;"><a href="/" style="display:inline-block;padding:4px 8px;border-radius:6px;background:#17223A;color:#98A4B6;font-size:16px;font-weight:700;line-height:1.5;text-decoration:none;">Home</a></div>`;
  return html
    // The site is navy only, so the example page always shows the email's dark version.
    // (The real email still follows the reader's light/dark setting.)
    .replace('<meta name="color-scheme" content="light dark">', '<meta name="color-scheme" content="dark">')
    .replace(":root { color-scheme: light dark;", ":root { color-scheme: dark;")
    .replace("@media (prefers-color-scheme: dark) {", "@media all {")
    .replace("<title>", '<meta name="robots" content="noindex"><title>')
    .replace(/(<body[^>]*>)/, `$1\n${bar}\n${home}`)
    .replace("[[UNSUB_LINK_EN]]", "/");
}

(async () => {
  const items = await fetchItems();
  const extras = await fetchExtras(items);

  fs.writeFileSync(
    path.join(ROOT, "example-email.html"),
    asWebPage(buildHtml(items, null, extras), {
      note: "This is an example of the weekly email.",
      backHref: "/",
      backLabel: "Sign up to get it every Thursday",
    }),
  );
  fs.writeFileSync(
    path.join(ROOT, "example-email-sponsored.html"),
    asWebPage(buildHtml(items, SAMPLE_SPONSOR, extras), {
      note: "Example email with a sponsored spot.",
      backHref: "/advertise",
      backLabel: "Back to advertising details",
    }),
  );
  console.log(`${items.length} games -> example-email.html, example-email-sponsored.html`);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
