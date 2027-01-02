// Creates this week's Mailjet campaign draft with the V2 email, sends a test copy, schedules the
// draft to go out 30 minutes later (auto-send.js), and emails a reminder saying when. The repo
// variable AUTO_SEND=off leaves it as a draft for you to send.
// Runs every day, but makes a draft only on Thursdays (Epic's weekly switch-over) or during
// the holiday event, when Epic gives away a new game each day: then there's a draft a day,
// named in the subject. Other days it stops without doing anything.
// Usage (from the repo root): node email-v2/create-draft.js   (FORCE=1: any day, even a repeat)
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const Mailjet = require("node-mailjet");
const { fetchItems, isHoliday } = require("./items");
const { fetchExtras } = require("../free-games/extras");
const { buildHtml, buildText } = require("./template");
const { sponsorFor } = require("./sponsor");
const { autoSend, scheduleSend, timeLabel, SEND_DELAY_MINUTES } = require("./auto-send");

const CONTACT_LIST_ID = 10422731; // EpicFreeGamesMail list
const SENDER_EMAIL = "hello@epicfreegamesmail.com";
const SENDER_NAME = "EFGM Newsletter";
const REVIEWER = process.env.TEST_EMAIL || "hello@erindhoxha.dev";
const MAILJET_CAMPAIGNS_URL = "https://app.mailjet.com/campaigns";

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

async function createDraft(mailjet, { subject, title, html, text }) {
  const campaigns = mailjet.post("campaigndraft", { version: "v3" });
  const draft = await campaigns.request({
    Locale: "en_US",
    Sender: SENDER_NAME,
    SenderName: SENDER_NAME,
    SenderEmail: SENDER_EMAIL,
    Subject: subject,
    ContactsListID: CONTACT_LIST_ID,
    Title: title.slice(0, 250),
  });
  const id = draft.body.Data[0].ID;

  await mailjet
    .post("campaigndraft", { version: "v3" })
    .id(id)
    .action("detailcontent")
    .request({ "Html-part": html, "Text-part": text });

  await mailjet
    .post("campaigndraft", { version: "v3" })
    .id(id)
    .action("test")
    .request({ Recipients: [{ Email: REVIEWER, Name: "Review" }] });

  return id;
}

// GitHub sometimes starts the scheduled run hours late, so a draft may already have been made by
// hand for this week's games. Returns that draft (made in the last 6 days for the same games), if any.
// The list filter isn't applied by Mailjet, so Steam and GOG drafts are in the results too; the title match
// picks out Epic ones.
async function findExistingDraft(mailjet, games) {
  const res = await mailjet
    .get("campaigndraft", { version: "v3" })
    .request({}, { ContactsListID: CONTACT_LIST_ID, Sort: "ID DESC", Limit: 100 });
  const since = Date.now() - 6 * 24 * 60 * 60 * 1000;
  return res.body.Data.find(
    (d) => new Date(d.CreatedAt).getTime() > since && String(d.Title).replace(/^Epic \d{4}-\d{2}-\d{2}: /, "") === games,
  );
}

// Epic switches games at 11:00 New York time, but its feed can be a few minutes behind. Until it has
// caught up nothing in it is free, or the new game is still called "Mystery Game".
const FEED_TRIES = 15;
const feedReady = (items) => items.some((i) => i.isFree) && !items.some((i) => i.isFree && i.isMystery);
async function currentItems(fetch = fetchItems, wait = () => new Promise((resolve) => setTimeout(resolve, 60 * 1000))) {
  for (let tries = 1; ; tries++) {
    const items = await fetch();
    if (feedReady(items)) return items;
    if (tries === FEED_TRIES) throw new Error(`Epic's feed has no new free game after ${FEED_TRIES} tries; no draft made. Run this again later.`);
    console.log("Epic's feed doesn't have the new free game yet; trying again in a minute");
    await wait();
  }
}

// On a day with a booked sponsor (see sponsor.js), its name goes in the subject too.
function subjectFor(items, holiday, sponsor, date = new Date().toDateString()) {
  const today = items.filter((i) => i.isDaily).map((i) => i.title).join(" + ");
  const subject = holiday
    ? `Claim today's game${today.includes(" + ") ? "s" : ""}: ${today}`
    : `Claim this week's games - ${date}`;
  return sponsor ? `${subject} + ${sponsor.name || sponsor.title}` : subject;
}

const nyWeekday = () => new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/New_York" }).format(new Date());

// A plain nudge, separate from the test copy, so a waiting draft doesn't get missed.
async function sendReminder(mailjet, { id, subject, items, extras, holiday, at = null }) {
  const also = extras.map((g) => ({ title: `Also free: ${g.title}`, status: g.url }));
  const listed = [...items, ...also];
  const lines = listed.map((i) => `- ${i.title}: ${i.status}`);
  await mailjet.post("send", { version: "v3.1" }).request({
    Messages: [
      {
        From: { Email: SENDER_EMAIL, Name: "EFGM bot" },
        To: [{ Email: REVIEWER }],
        Subject: at ? `Scheduled: Epic email goes out at ${timeLabel(at)} (${new Date().toDateString()})` : `Review needed: Epic draft ready (${new Date().toDateString()})`,
        TextPart: at ? [
          `${holiday ? "Today's holiday" : "This week's"} Epic Free Games Mail email goes out to subscribers at ${timeLabel(at)}, ${SEND_DELAY_MINUTES} minutes after the test copy.`,
          "",
          `Draft #${id}: "${subject}"`,
          ...lines,
          "",
          `Check the test copy in your inbox. To stop it, open Mailjet > Campaigns before then and cancel the scheduled campaign: ${MAILJET_CAMPAIGNS_URL}`,
        ].join("\n") : [
          `${holiday ? "Today's holiday" : "This week's"} Epic Free Games Mail draft is waiting in Mailjet. Nothing has been sent to subscribers.`,
          "",
          `Draft #${id}: "${subject}"`,
          ...lines,
          "",
          "1. Check the test copy in your inbox.",
          `2. Open Mailjet > Campaigns > Drafts: ${MAILJET_CAMPAIGNS_URL}`,
          "3. Click Send (or schedule it).",
        ].join("\n"),
        HTMLPart: at ? `<p>${holiday ? "Today's holiday" : "This week's"} Epic Free Games Mail email goes out to subscribers at <b>${timeLabel(at)}</b>, ${SEND_DELAY_MINUTES} minutes after the test copy.</p>
<p><b>Draft #${id}:</b> ${esc(subject)}</p>
<ul>${listed.map((i) => `<li><b>${esc(i.title)}</b>: ${esc(i.status)}</li>`).join("")}</ul>
<p>Check the test copy in your inbox. To stop it, open <a href="${MAILJET_CAMPAIGNS_URL}">Mailjet &rsaquo; Campaigns</a> before then and cancel the scheduled campaign.</p>` : `<p>${holiday ? "Today's holiday" : "This week's"} Epic Free Games Mail draft is waiting in Mailjet. Nothing has been sent to subscribers.</p>
<p><b>Draft #${id}:</b> ${esc(subject)}</p>
<ul>${listed.map((i) => `<li><b>${esc(i.title)}</b>: ${esc(i.status)}</li>`).join("")}</ul>
<ol><li>Check the test copy in your inbox.</li><li>Open <a href="${MAILJET_CAMPAIGNS_URL}">Mailjet &rsaquo; Campaigns &rsaquo; Drafts</a>.</li><li>Click <b>Send</b> (or schedule it).</li></ol>`,
      },
    ],
  });
}

async function main() {
  const { MJ_APIKEY_PUBLIC, MJ_APIKEY_PRIVATE } = process.env;
  if (!MJ_APIKEY_PUBLIC || !MJ_APIKEY_PRIVATE) throw new Error("MJ_APIKEY_PUBLIC / MJ_APIKEY_PRIVATE missing");

  const items = await currentItems();

  const holiday = isHoliday(items);
  const forced = process.env.FORCE === "1";
  if (!holiday && !forced && nyWeekday() !== "Thu") {
    console.log(`not Thursday in New York (${nyWeekday()}) and no holiday giveaway; no draft today`);
    return;
  }

  const sponsor = sponsorFor();
  const subject = subjectFor(items, holiday, sponsor);
  const games = items.map((i) => i.title).join(", ");
  const title = `Epic ${new Date().toISOString().slice(0, 10)}: ${games}`;

  const mailjet = Mailjet.apiConnect(MJ_APIKEY_PUBLIC, MJ_APIKEY_PRIVATE);
  // FORCE=1 makes a new draft anyway.
  const existing = forced ? null : await findExistingDraft(mailjet, games.slice(0, 250 - 16));
  if (existing) {
    console.log(`draft ${existing.ID} "${existing.Title}" already exists for these games; not creating another (FORCE=1 to override)`);
    return;
  }
  // Other free games on Epic, for the small grid. They don't count as new games above, so a change here
  // alone doesn't make another draft.
  const extras = await fetchExtras(items);
  const id = await createDraft(mailjet, { subject, title, html: buildHtml(items, sponsor, extras), text: buildText(items, sponsor, extras) });
  console.log(`created draft ${id} "${subject}" with ${items.length} games and ${extras.length} extras, test sent to ${REVIEWER}`);

  // Scheduled to go out on its own (auto-send.js). If Mailjet refuses, it stays a draft and the
  // reminder asks you to send it.
  let at = null;
  if (autoSend()) {
    try {
      at = await scheduleSend(mailjet, id);
      console.log(`draft ${id} scheduled for ${at.toISOString()}`);
    } catch (err) {
      console.error(`scheduling draft ${id} failed: ${err.response?.data ? JSON.stringify(err.response.data) : err.message}`);
    }
  }

  try {
    await sendReminder(mailjet, { id, subject, items, extras, holiday, at });
    console.log(`reminder sent to ${REVIEWER}`);
  } catch (err) {
    // The draft exists either way, so don't fail the run over the reminder.
    console.error(`reminder failed: ${err.response?.data ? JSON.stringify(err.response.data) : err.message}`);
  }
}

if (require.main === module)
  main().catch((err) => {
    console.error(err.response?.data ? JSON.stringify(err.response.data) : err.message);
    process.exit(1);
  });

module.exports = { currentItems, subjectFor };
