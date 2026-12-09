// Builds the example emails linked from the website, using this week's real games:
//   example-email.html            what subscribers get (linked from the home page)
//   example-email-sponsored.html  the same with a "Your game here" ad (linked from advertise.html)
// Sends nothing. Re-run now and then so the games in the examples stay recent, then commit.
// Usage (from the repo root): node email-v2/examples.js
const fs = require("fs");
const path = require("path");
const { fetchItems } = require("./items");
const { buildHtml } = require("./template");

const ROOT = path.join(__dirname, "..");

const SAMPLE_SPONSOR = {
  title: "Your game here",
  description:
    "This is where your ad goes: a short description of your game or product, up to about 170 characters, with your own image and button.",
  image: "https://epicfreegamesmail.com/img/example-sponsor.svg",
  url: "https://epicfreegamesmail.com/advertise.html",
  cta: "Your button text",
};

// Turns the email into a web page: no search indexing, a bar saying it's an example,
// and a harmless link in place of Mailjet's unsubscribe placeholder.
function asWebPage(html, { note, backHref, backLabel }) {
  const bar = `<div style="padding:12px 16px;background:#27272A;color:#D4D4D8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;text-align:center;">${note} <a href="${backHref}" style="color:#8DA2F5;">${backLabel}</a></div>`;
  return html
    .replace("<title>", '<meta name="robots" content="noindex"><title>')
    .replace(/(<body[^>]*>)/, `$1\n${bar}`)
    .replace("[[UNSUB_LINK_EN]]", "/");
}

(async () => {
  const items = await fetchItems();

  fs.writeFileSync(
    path.join(ROOT, "example-email.html"),
    asWebPage(buildHtml(items, null), {
      note: "This is an example of the weekly email.",
      backHref: "/",
      backLabel: "Sign up to get it every Thursday",
    }),
  );
  fs.writeFileSync(
    path.join(ROOT, "example-email-sponsored.html"),
    asWebPage(buildHtml(items, SAMPLE_SPONSOR), {
      note: "Example email with a sponsored spot.",
      backHref: "/advertise.html",
      backLabel: "Back to advertising details",
    }),
  );
  console.log(`${items.length} games -> example-email.html, example-email-sponsored.html`);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
