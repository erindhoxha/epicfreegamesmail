// The dashboard: clicks per send, countries and a table for each newsletter. /admin has all of them with
// their totals first, and /admin/epic, /admin/steam and /admin/gog have one each. It loads nothing else.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const pct = (part, whole) => (whole ? `${Math.round((100 * part) / whole)}%` : "–");
const names = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (c) => (c === "??" ? "Unknown" : names.of(c) || c);
const shortDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const plural = (n, word) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;

// Clicks added together by country, most first.
function byCountry(rows) {
  const sums = {};
  for (const r of rows) sums[r.country] = (sums[r.country] || 0) + r.clicks;
  return Object.entries(sums).sort((a, b) => b[1] - a[1]);
}

// One decimal under 10%, so small countries don't all show as 0% or 1%.
const share = (n, total) => `${((100 * n) / total).toFixed((100 * n) / total < 10 ? 1 : 0)}%`;

// Every country with its clicks and share, most first. entries: [name, clicks].
function countryList(entries) {
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  return `<table class="list"><thead><tr><th>Country</th><th class="r">Clicks</th><th class="r">Share</th></tr></thead><tbody>${entries
    .map(([name, n]) => `<tr><td>${esc(name)}</td><td class="r">${n}</td><td class="r">${share(n, total)}</td></tr>`)
    .join("")}</tbody></table>`;
}

function columns(sends) {
  const max = Math.max(1, ...sends.map((s) => s.readers));
  return `<div class="cols" role="img" aria-label="Readers who clicked, per email. The table below has the same numbers.">${sends
    .map((s) => {
      const tip = `${shortDate(s.date)}: ${s.subject}\n${s.readers} of ${s.sent} clicked (${pct(s.readers, s.sent)})`;
      return `<div class="col" data-tip="${esc(tip)}"><span class="n">${s.readers}</span><i style="height:${(150 * s.readers) / max}px"></i><span class="d">${shortDate(s.date)}</span></div>`;
    })
    .join("")}</div>`;
}

function bars(entries) {
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  const max = Math.max(1, ...entries.map(([, n]) => n));
  return `<div class="bars">${entries
    .map(
      ([name, n]) =>
        `<div class="bar" data-tip="${esc(`${name}: ${plural(n, "click")} (${share(n, total)})`)}"><span class="name">${esc(name)}</span><span class="track"><i style="width:${(100 * n) / max}%"></i><span class="n">${share(n, total)}</span></span></div>`,
    )
    .join("")}</div>`;
}

function countries(rows) {
  const all = byCountry(rows).map(([c, n]) => [countryName(c), n]);
  if (!all.length) return `<p class="muted">No clicks counted by country yet. They're counted since December 22, 2026.</p>`;
  const rest = all.slice(9).reduce((sum, [, n]) => sum + n, 0);
  const total = all.reduce((sum, [, n]) => sum + n, 0);
  return `${bars(rest ? [...all.slice(0, 9), ["Other countries", rest]] : all)}
<details><summary>All ${all.length === 1 ? "1 country" : `${all.length} countries`}, ${plural(total, "click")}</summary>${countryList(all)}</details>`;
}

function table(sends) {
  const rows = [...sends].reverse().map((s) => {
    const all = byCountry(s.rows).map(([c, n]) => [countryName(c), n]);
    const total = all.reduce((sum, [, n]) => sum + n, 0);
    const top = esc(all.slice(0, 3).map(([name, n]) => `${name} ${share(n, total)}`).join(", ") || "–");
    const where = all.length > 3 ? `<details><summary>${top}</summary>${countryList(all)}</details>` : top;
    const ads = Object.entries(s.sponsors).map(([l, n]) => `${l}: ${n}`).join(", ");
    return `<tr><td>${shortDate(s.date)}</td><td>${esc(s.subject)}</td><td class="r">${s.sent}</td><td class="r">${s.opened} (${pct(s.opened, s.sent)})</td><td class="r">${s.readers} (${pct(s.readers, s.sent)})</td><td>${where}</td><td>${esc(ads || "–")}</td></tr>`;
  });
  return `<div class="scroll"><table><thead><tr><th>Date</th><th>Email</th><th class="r">Sent</th><th class="r">Opened</th><th class="r">Clicked</th><th>Countries</th><th>Sponsor clicks</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
}

const CHART_SENDS = 10;
const TOTAL_DAYS = 30;

// The newsletters side by side, and their countries together.
function totals(newsletters, now) {
  const recent = newsletters.map(({ name, sends }) => ({ name, sends: sends.filter((s) => now - Date.parse(s.date) < TOTAL_DAYS * 24 * 3600 * 1000) }));
  const row = (name, sends) => {
    const sum = (field) => sends.reduce((total, s) => total + s[field], 0);
    const sent = sum("sent");
    return `<td>${esc(name)}</td><td class="r">${sends.length}</td><td class="r">${sent.toLocaleString("en-US")}</td><td class="r">${sum("opened").toLocaleString("en-US")} (${pct(sum("opened"), sent)})</td><td class="r">${sum("readers").toLocaleString("en-US")} (${pct(sum("readers"), sent)})</td>`;
  };
  return `<section><h2>All newsletters</h2><div class="grid">
<div class="card"><h3>Last ${TOTAL_DAYS} days</h3><div class="scroll"><table><thead><tr><th>Newsletter</th><th class="r">Emails</th><th class="r">Sent</th><th class="r">Opened</th><th class="r">Clicked</th></tr></thead><tbody>${recent
    .map((n) => `<tr>${row(n.name, n.sends)}</tr>`)
    .join("")}<tr class="sum">${row("All", recent.flatMap((n) => n.sends))}</tr></tbody></table></div>
<p class="muted small">Added up over every email, so someone who clicks in three emails counts three times.</p></div>
<div class="card"><h3>Clicks by country, all newsletters</h3>${countries(newsletters.flatMap((n) => n.sends.flatMap((s) => s.rows)))}</div></div></section>`;
}

// newsletters: [{ name, sends: [{ date, subject, sent, opened, readers, sponsors, rows }] }], newest send first.
// rows: the send's clicks by country. updated: when Mailjet's numbers were read, or null.
// only: the newsletter to show, such as "Epic", or null for all of them.
export function clickPage(newsletters, updated, only = null, now = Date.now()) {
  const link = (name, path) => `<a href="${path}"${name === (only || "All") ? ' aria-current="page"' : ""}>${esc(name)}</a>`;
  const nav = [link("All", "/admin"), ...newsletters.map((n) => link(n.name, `/admin/${n.name.toLowerCase()}`))].join("");
  const shown = newsletters.filter((n) => !only || n.name === only);
  const sections = shown.map(({ name, sends }) => {
    if (!sends.length) return `<section><h2>${esc(name)}</h2><p class="muted">No recent sends.</p></section>`;
    const inOrder = [...sends].reverse();
    return `<section><h2>${esc(name)}</h2>
<div class="grid"><div class="card"><h3>Readers who clicked, per email</h3>${columns(inOrder.slice(-CHART_SENDS))}</div>
<div class="card"><h3>Clicks by country, all emails below</h3>${countries(sends.flatMap((s) => s.rows))}</div></div>
<div class="card">${table(inOrder)}</div></section>`;
  });
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="3600"><title>${only ? `${esc(only)} clicks` : "Newsletter clicks"}</title>
<style>
:root{color-scheme:light dark;--page:#f9f9f9;--card:#fff;--ink:#191919;--muted:#666;--line:#e7e7e7;--base:#c2c2c2;--blue:#257de0}
@media (prefers-color-scheme:dark){:root{--page:#0b0b0b;--card:#191919;--ink:#efefef;--muted:#9c9c9c;--line:#303030;--base:#474747;--blue:#338ced}}
*{box-sizing:border-box}body{margin:0 auto;max-width:1120px;padding:32px 20px 60px;background:var(--page);color:var(--ink);font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
h1{font-size:26px;margin:0}h2{font-size:20px;margin:40px 0 12px}h3{font-size:14px;margin:0 0 16px}.muted{color:var(--muted);margin:4px 0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:16px;margin-bottom:16px}.card{min-width:0;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:18px 20px}
.cols{display:flex;align-items:flex-end;gap:4px}.col{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end}
.col i{display:block;width:min(24px,80%);background:var(--blue);border-radius:4px 4px 0 0}.col .d{width:100%;text-align:center;border-top:1px solid var(--base);padding-top:6px;color:var(--muted);font-size:11px;white-space:nowrap}
.n{font-size:12px;font-variant-numeric:tabular-nums}.bar{display:flex;align-items:center;gap:12px;padding:4px 0}.bar .name{width:120px;flex:none;color:var(--muted)}
.track{flex:1;display:flex;align-items:center;gap:8px;padding-right:36px}.track i{display:block;height:16px;min-width:2px;flex:none;background:var(--blue);border-radius:0 4px 4px 0}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse}th{color:var(--muted);font-weight:500;font-size:12px;text-align:left}th,td{padding:8px 12px 8px 0;border-bottom:1px solid var(--line);vertical-align:top}tr:last-child td{border-bottom:0}.r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}td:first-child{white-space:nowrap}
details{margin-top:14px}td details{margin:0}summary{cursor:pointer;color:var(--muted)}td summary{color:inherit}.list{margin-top:8px}.list td,.list th{padding:5px 12px 5px 0}
#tip{position:fixed;pointer-events:none;background:var(--ink);color:var(--card);padding:6px 10px;border-radius:6px;font-size:12px;white-space:pre-line;max-width:280px}
nav{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 24px}nav a{padding:6px 14px;border:1px solid var(--line);border-radius:99px;color:var(--muted);text-decoration:none}nav a[aria-current]{background:var(--ink);border-color:var(--ink);color:var(--card)}.sum td{font-weight:600}.small{font-size:12px;margin-top:12px}
</style></head><body>
<nav>${nav}</nav>
<h1>Newsletter clicks</h1><p class="muted">${updated ? `Updated ${esc(new Date(updated).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Belgrade" }))}, and every hour.` : "Not updated yet."} Clicked counts each reader once. Countries and sponsor clicks count every click.</p>
${only ? "" : totals(newsletters, now)}
${sections.join("\n")}
<div id="tip" hidden></div>
<script>
var tip=document.getElementById("tip");
addEventListener("pointermove",function(e){var el=e.target.closest&&e.target.closest("[data-tip]");tip.hidden=!el;if(!el)return;tip.textContent=el.dataset.tip;
tip.style.left=Math.max(8,Math.min(e.clientX+14,innerWidth-tip.offsetWidth-8))+"px";tip.style.top=Math.max(8,Math.min(e.clientY+14,innerHeight-tip.offsetHeight-8))+"px"});
</script></body></html>`;
}
