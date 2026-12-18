// Email HTML built in code for Epic Free Games Mail.
//
// Card per game (image, title, date, description, button), in a restrained
// black/white/grey palette. No coloured badges or accent borders, except in the holiday
// edition (a one-day giveaway in the list): a garland banner, green tag and button, and a ribbon.
//
// Light is the default (inline styles). Dark mode comes from a prefers-color-scheme
// <style> block, which Apple Mail, iOS Mail and Outlook (mac/iOS) honour.
// Gmail ignores that block and auto-darkens light emails on its own, which looks fine;
// a dark-first email is what Gmail inverts into white, so don't go back to that.

const { sponsorFor } = require("./sponsor");

const LIGHT = {
  page: "#FFFFFF", // no visible frame around the cards
  card: "#FFFFFF",
  border: "#E4E4E7",
  ink: "#18181B",
  text: "#3F3F46",
  muted: "#71717A",
  btnBg: "#2F6FE0",
  btnText: "#FFFFFF",
  link: "#2F6FE0",
  tagBg: "#F4F4F5",
};

// Navy and blue, like the free games list page (free-games/page.js).
const DARK = {
  page: "#0E1424",
  card: "#111A2E",
  border: "#1F2A44",
  ink: "#D5DCE6",
  text: "#98A4B6",
  muted: "#8A97AD",
  btnBg: "#2F6FE0",
  btnText: "#FFFFFF",
  link: "#6EA8FF", // lighter blue so links stay readable on dark
  tagBg: "#17223A",
};

const C = LIGHT;
// Same stack as the website (styles/custom.css).
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const STEAM_URL = "https://steamfreegamesmail.com/?utm_source=efgm&utm_medium=email&utm_campaign=crosspromo";
const GOG_URL = "https://gogfreegamesmail.com/?utm_source=efgm&utm_medium=email&utm_campaign=crosspromo";
const SITE_URL = "https://epicfreegamesmail.com";
const COFFEE_URL = "https://www.buymeacoffee.com/erindhoxha";
const ADVERTISE_URL = "https://epicfreegamesmail.com/advertise";

// Each class swaps one colour in dark mode. Outlook's phone apps mark dark mode with
// [data-ogsc] (text colours) and [data-ogsb] (backgrounds), so the rules are repeated for both.
const darkRules = (p = "") => `
  ${p}.bg { background:${DARK.page} !important; }
  ${p}.card { background:${DARK.card} !important; border-color:${DARK.border} !important; }
  ${p}.rule { border-color:${DARK.border} !important; }
  ${p}.ink, ${p}.ink a { color:${DARK.ink} !important; }
  ${p}.txt, ${p}.txt a { color:${DARK.text} !important; }
  ${p}.muted, ${p}.muted a { color:${DARK.muted} !important; }
  ${p}.tag { background:${DARK.tagBg} !important; color:${DARK.text} !important; }
  ${p}.btn { background:${DARK.btnBg} !important; }
  ${p}.btn a { color:${DARK.btnText} !important; }
  ${p}a.link { color:${DARK.link} !important; }`;

const STYLE = `<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {${darkRules()}
  }
  ${darkRules("[data-ogsc] ")}
  ${darkRules("[data-ogsb] ")}
  /* Gmail only (u + .body): keeps white button text white in Gmail's own dark mode.
     The button colour itself is protected by background-image, which Gmail doesn't recolour. */
  u + .body .gm-screen { background:#000; mix-blend-mode:screen; display:inline-block; }
  u + .body .gm-diff { background:#000; mix-blend-mode:difference; display:inline-block; }
  @media (max-width: 480px) { .pad { padding-left:20px !important; padding-right:20px !important; } }
</style>`;

const esc = (value = "") =>
  String(value).replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch],
  );

const truncate = (text, max = 170) => {
  if (!text || text.length <= max) return text || "";
  return `${text.slice(0, text.lastIndexOf(" ", max)).replace(/[,.;:]$/, "")}…`;
};

const p = (html, { cls = "txt", size = 15, color = C.text, margin = "0 0 12px", extra = "" } = {}) =>
  `<p class="${cls}" style="margin:${margin};font-family:${FONT};font-size:${size}px;line-height:1.55;color:${color};${extra}">${html}</p>`;

const link = (href, label, cls = "link", color = C.link) =>
  `<a class="${cls}" href="${esc(href)}" target="_blank" style="color:${color};text-decoration:underline;text-underline-offset:2px;">${label}</a>`;

const button = (href, label, bg) => `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
    <td${bg ? "" : ' class="btn"'} bgcolor="${bg || C.btnBg}" style="border-radius:6px;background:${bg || C.btnBg};background-image:linear-gradient(${bg || C.btnBg},${bg || C.btnBg});">
      <a href="${esc(href)}" target="_blank" style="display:inline-block;padding:12px 22px;font-family:${FONT};font-size:15px;font-weight:600;color:${C.btnText};text-decoration:none;"><span class="gm-screen"><span class="gm-diff">${label}&nbsp;&rarr;</span></span></a>
    </td>
  </tr></table>`;

// Small neutral label, e.g. "Free now" / "Next week". Grey, never coloured.
const tag = (label) =>
  `<span class="tag" style="display:inline-block;padding:3px 8px;border-radius:4px;background:${C.tagBg};font-family:${FONT};font-size:12px;font-weight:600;color:${C.text};">${label}</span>`;

// Holiday colours: green tag and button, a red and green ribbon (a red tag looked like an error). Same in light and dark mode,
// so they have no dark-mode class.
const RED = "#C8323C";
const GREEN = "#1F7A4D";
const holidayTag = (label) =>
  `<span style="display:inline-block;padding:3px 8px;border-radius:4px;background:${GREEN};font-family:${FONT};font-size:12px;font-weight:600;color:#FFFFFF;">${label}</span>`;
const ribbon = () =>
  `<tr><td style="padding:0 4px 24px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${Array.from(
    { length: 24 },
    (_, i) => `<td height="6" bgcolor="${i % 2 ? GREEN : RED}" style="height:6px;line-height:6px;font-size:0;background:${i % 2 ? GREEN : RED};${i === 0 ? "border-radius:3px 0 0 3px;" : i === 23 ? "border-radius:0 3px 3px 0;" : ""}">&nbsp;</td>`,
  ).join("")}</tr></table></td></tr>`;

function tagFor(item) {
  if (item.isDaily) return "Free today";
  if (item.isFree) return "Free now";
  if (item.isDiscount) return "On sale";
  if (item.isMystery) return "Coming soon";
  return "Next week";
}

// The tag already says "Free now" / "Next week", so drop that from the date line:
// "Free now until 19th of November…" -> "Until 19th of November…"
const dateLine = (status) =>
  status
    .replace(/^(Free|Discounted) now until /, "Until ")
    .replace(/^Coming soon from /, "From ")
    .replace(/^Coming soon$/, "Date to be announced");

function priceLine(item) {
  if (!item.price) return "";
  const now = item.isFree ? "Free" : esc(item.discountedPrice);
  return p(
    `<span class="muted" style="text-decoration:line-through;color:${C.muted};">${esc(item.price)}</span>&nbsp;&nbsp;<strong class="ink" style="color:${C.ink};">${now}</strong>`,
    { margin: "0 0 18px" },
  );
}

function gameCard(item) {
  const img = item.image
    ? `<tr><td>${item.url ? `<a href="${esc(item.url)}" target="_blank">` : ""}<img src="${esc(item.image)}" width="552" alt="${esc(item.title)}" style="display:block;width:100%;max-width:552px;height:auto;border:0;border-radius:8px 8px 0 0;">${item.url ? "</a>" : ""}</td></tr>`
    : "";
  return `
  <tr><td style="padding:0 0 20px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="card" bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.border};border-radius:8px;">
      ${img}
      <tr><td class="pad" style="padding:20px 24px 24px;">
        <p style="margin:0 0 10px;">${item.isDaily ? holidayTag(tagFor(item)) : tag(tagFor(item))}</p>
        ${p(esc(item.title), { cls: "ink", size: 20, color: C.ink, margin: "0 0 4px", extra: "font-weight:700;line-height:1.3;" })}
        ${p(esc(dateLine(item.status)), { cls: "muted", size: 14, color: C.muted, margin: "0 0 12px" })}
        ${item.description ? p(esc(truncate(item.description)), { margin: "0 0 16px" }) : ""}
        ${priceLine(item)}
        ${item.url ? button(item.url, item.isFree ? "Claim on Epic" : "See the deal", item.isDaily ? GREEN : undefined) : ""}
      </td></tr>
    </table>
  </td></tr>`;
}

// Paid spot (see sponsor.js). Same card as a game, with a "Sponsored" tag instead of
// "Free now", so it's clearly an ad without looking out of place.
function sponsorCard(s) {
  const img = s.image
    ? `<tr><td><a href="${esc(s.url)}" target="_blank"><img src="${esc(s.image)}" width="552" alt="${esc(s.title)}" style="display:block;width:100%;max-width:552px;height:auto;border:0;border-radius:8px 8px 0 0;"></a></td></tr>`
    : "";
  return `
  <tr><td style="padding:0 0 20px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="card" bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.border};border-radius:8px;">
      ${img}
      <tr><td class="pad" style="padding:20px 24px 24px;">
        <p style="margin:0 0 10px;">${tag("Sponsored")}</p>
        ${p(esc(s.title), { cls: "ink", size: 20, color: C.ink, margin: "0 0 8px", extra: "font-weight:700;line-height:1.3;" })}
        ${s.description ? p(esc(truncate(s.description)), { margin: "0 0 16px" }) : ""}
        ${button(s.url, esc(s.cta || "Learn more"))}
      </td></tr>
    </table>
  </td></tr>`;
}

// Other games free on Epic that aren't its own giveaway (free-games/extras.js): a small two-column
// grid, so they don't compete with the main game. GamerPower's terms ask for a link back: it's in the footer.
const GAMERPOWER_URL = "https://www.gamerpower.com";
const shortDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const dollars = (g) => (g.original_price ? `$${g.original_price.toFixed(2)}` : "");

function extraCell(g) {
  const url = esc(g.url);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="card" bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.border};border-radius:8px;">
          ${g.image ? `<tr><td><a href="${url}" target="_blank"><img src="${esc(g.image)}" width="268" alt="" style="display:block;width:100%;max-width:268px;height:auto;border:0;border-radius:8px 8px 0 0;"></a></td></tr>` : ""}
          <tr><td style="padding:10px 12px 12px;">
            <p class="ink" style="margin:0 0 2px;font-family:${FONT};font-size:15px;font-weight:600;line-height:1.35;color:${C.ink};"><a href="${url}" target="_blank" style="color:${C.ink};text-decoration:none;">${esc(g.title)}</a></p>
            ${p(`${dollars(g) ? `<span style="text-decoration:line-through;">${dollars(g)}</span>&nbsp; ` : ""}Until ${shortDate(g.free_until)}`, { cls: "muted", size: 13, color: C.muted, margin: "0" })}
          </td></tr>
        </table>`;
}

function extrasGrid(extras) {
  if (!extras.length) return "";
  const rows = [];
  for (let i = 0; i < extras.length; i += 2) rows.push(extras.slice(i, i + 2));
  return `
  <tr><td style="padding:12px 4px 12px;">
    ${p("Also free on Epic", { cls: "ink", size: 18, color: C.ink, margin: "0 0 2px", extra: "font-weight:700;line-height:1.3;" })}
    ${p("Smaller games you can claim and keep too.", { cls: "muted", size: 14, color: C.muted, margin: "0" })}
  </td></tr>
  <tr><td style="padding:0 0 8px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed;">${rows
      .map(([a, b]) => `
      <tr>
        <td width="50%" valign="top" style="padding:0 6px 12px 0;">${extraCell(a)}</td>
        <td width="50%" valign="top" style="padding:0 0 12px 6px;">${b ? extraCell(b) : "&nbsp;"}</td>
      </tr>`)
      .join("")}
    </table>
  </td></tr>`;
}

const steamNote = () => `
  <tr><td style="padding:12px 4px 8px;">
    ${p(`<strong class="ink" style="color:${C.ink};">P.S.</strong> I also run a ${link(STEAM_URL, "Steam version")} that emails you when Steam games go 100% off or are free for the weekend, and a ${link(GOG_URL, "GOG version")} for free GOG games. Sign up if you play there too.`, { margin: "0 0 14px" })}
    ${p(`If these emails save you some money, you can ${link(COFFEE_URL, "buy me a coffee")}. Thanks for reading!`, { margin: "0 0 4px" })}
    ${p("Erind", { cls: "ink", color: C.ink, margin: "0", extra: "font-weight:600;" })}
  </td></tr>`;

// credit: adds the link to GamerPower, for an email with the extra games.
const footer = (credit) => `
  <tr><td style="padding:24px 4px 0;"><div class="rule" style="border-top:1px solid ${C.border};font-size:0;line-height:0;">&nbsp;</div></td></tr>
  <tr><td style="padding:16px 4px 0;">
    ${p(`You're getting this because you signed up at ${link(SITE_URL, "epicfreegamesmail.com", "muted", C.muted)}.`, { cls: "muted", size: 12, color: C.muted, margin: "0 0 4px" })}
    ${p(link("[[UNSUB_LINK_EN]]", "Unsubscribe", "muted", C.muted), { cls: "muted", size: 12, color: C.muted, margin: "0 0 4px" })}
    ${p(`Not affiliated with Epic Games. ${credit ? `Extra games via ${link(GAMERPOWER_URL, "GamerPower", "muted", C.muted)}. ` : ""}${link(ADVERTISE_URL, "Advertise in this email", "muted", C.muted)}`, { cls: "muted", size: 12, color: C.muted, margin: "0" })}
  </td></tr>`;

// Over the holidays (a one-day giveaway in the list) the email is about today's game.
const MYSTERY_URL = "https://epicfreegamesmail.com/epic-mystery-games";
// A garland with baubles across the top (drawn by holiday-banner.js). An image, because most
// email clients drop anything positioned at the sides. Transparent, for light and dark mode.
const HOLIDAY_BANNER = "https://epicfreegamesmail.com/img/holiday-banner.png";
const banner = () =>
  `<tr><td style="padding:0 0 20px;"><img src="${HOLIDAY_BANNER}" width="552" height="75" alt="" style="display:block;width:100%;max-width:552px;height:auto;border:0;"></td></tr>`;
const heading = (holiday) =>
  holiday ? "Today's free holiday game on the Epic Games Store" : "Free this week on the Epic Games Store";

// The page around the rows: styles, hidden preview text and the 552px column.
function page(preheader, rows) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>Epic Free Games Mail</title>
${STYLE}
</head>
<body class="body bg" style="margin:0;padding:0;background:${C.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg" bgcolor="${C.page}" style="background:${C.page};"><tr><td align="center" style="padding:32px 16px 40px;">
  <table role="presentation" width="552" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:552px;">
${rows}  </table>
</td></tr></table>
</body></html>`;
}

// extras: the small "Also free on Epic" grid, from fetchExtras() in free-games/extras.js.
function buildHtml(items, sponsor = sponsorFor(), extras = []) {
  const free = items.filter((i) => i.isFree);
  const holiday = items.some((i) => i.isDaily);
  const preheader = free.length
    ? `Free on Epic ${holiday ? "today" : "this week"}: ${free.map((i) => i.title).join(", ")}`
    : "This week's Epic Games Store deals";
  const intro = holiday
    ? `Epic is giving away a new game every day over the holidays, and each one is free for 24 hours. Claim today's before it ends and it's yours to keep. ${link(MYSTERY_URL, "See every holiday game so far")}.`
    : "Claim them before the deadline and they're yours to keep.";

  return page(
    preheader,
    `    ${holiday ? banner() : ""}
    <tr><td style="padding:0 4px 24px;">
      ${p("Epic Free Games Mail", { cls: "muted", size: 16, color: C.muted, margin: "0 0 10px" })}
      ${p(heading(holiday), { cls: "ink", size: 26, color: C.ink, margin: "0 0 8px", extra: "font-weight:700;line-height:1.25;letter-spacing:-0.3px;" })}
      ${p(intro, { cls: "muted", color: C.muted, margin: "0" })}
    </td></tr>
    ${holiday ? ribbon() : ""}
    ${items.map(gameCard).join("")}
    ${sponsor ? sponsorCard(sponsor) : ""}
    ${extrasGrid(extras)}
    ${steamNote()}
    ${footer(extras.length > 0)}
`,
  );
}

function buildText(items, sponsor = sponsorFor(), extras = []) {
  const holiday = items.some((i) => i.isDaily);
  const lines = [heading(holiday), ""];
  if (holiday) lines.push(`Epic is giving away a new game every day over the holidays, each free for 24 hours. Every holiday game so far: ${MYSTERY_URL}`, "");
  for (const item of items) {
    lines.push(item.title, item.status);
    if (item.url) lines.push(item.url);
    lines.push("");
  }
  if (sponsor) {
    lines.push(`Sponsored: ${sponsor.title}`);
    if (sponsor.description) lines.push(truncate(sponsor.description));
    lines.push(sponsor.url, "");
  }
  if (extras.length) {
    lines.push("Also free on Epic:", "");
    for (const g of extras) lines.push(`${g.title}, until ${shortDate(g.free_until)}`, g.url, "");
  }
  lines.push(
    "P.S. I also run a Steam version that emails you when Steam games go 100% off or are free for the weekend, and a GOG version for free GOG games:",
    `Steam: ${STEAM_URL}`,
    `GOG: ${GOG_URL}`,
    "",
    `Buy me a coffee: ${COFFEE_URL}`,
    "Erind",
    "",
    "Unsubscribe: [[UNSUB_LINK_EN]]",
    `Advertise in this email: ${ADVERTISE_URL}`,
    ...(extras.length ? [`Extra games via GamerPower: ${GAMERPOWER_URL}`] : []),
  );
  return lines.join("\n");
}

// The welcome email for a new subscriber (send-welcome.js), with the games that are free right
// now. Without any (Epic's feed is down) it links to the website's list instead.
const WELCOME_HEADING = "Thanks for signing up to Epic Free Games Mail";
const welcomeIntro = (holiday) =>
  holiday
    ? "Epic is giving away a new game every day over the holidays, so you'll get an email for each one. After that it's back to every Thursday."
    : "Every Thursday, when the new free games go live on the Epic Games Store, you'll get an email with what's free and how long you have to claim it.";

function buildWelcomeHtml(items) {
  const free = items.filter((i) => i.isFree);
  const holiday = free.some((i) => i.isDaily);
  return page(
    free.length ? `Free on Epic right now: ${free.map((i) => i.title).join(", ")}` : "Here's what to expect",
    `
    <tr><td style="padding:0 4px 24px;">
      ${p(WELCOME_HEADING, { cls: "ink", size: 20, color: C.ink, margin: "0 0 12px", extra: "font-weight:600;line-height:1.35;" })}
      ${p(welcomeIntro(holiday), { margin: "0" })}
    </td></tr>
    <tr><td style="padding:0 4px 16px;">
      ${
        free.length
          ? p("Free right now:", { margin: "0" })
          : button(`${SITE_URL}/free-games`, "See the free games")
      }
    </td></tr>
    ${free.map(gameCard).join("")}
    ${steamNote()}
    ${footer()}
`,
  );
}

function buildWelcomeText(items) {
  const free = items.filter((i) => i.isFree);
  const lines = [
    WELCOME_HEADING,
    "",
    welcomeIntro(free.some((i) => i.isDaily)),
    "",
  ];
  if (free.length) {
    lines.push("Free right now:", "");
    for (const item of free) lines.push(item.title, item.status, item.url, "");
  } else lines.push(`See the free games: ${SITE_URL}/free-games`, "");
  lines.push(
    `I also run a Steam version: ${STEAM_URL}`,
    `and a GOG version: ${GOG_URL}`,
    "",
    "Erind",
    "",
    "Unsubscribe: [[UNSUB_LINK_EN]]",
  );
  return lines.join("\n");
}

module.exports = { buildHtml, buildText, buildWelcomeHtml, buildWelcomeText };
